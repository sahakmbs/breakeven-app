import type { Brand, Evidence, Event, Match, User } from "@prisma/client";
import { db } from "./db";
import { chatJSON } from "./ai";
import { features } from "./config";
import { replyAddressFor, sendEmail } from "./email";
import { logActivity } from "./activity";
import { getNumberSetting } from "./settings";

type Ctx = {
  event: Event & { owner: User };
  brand: Brand & { evidence: Evidence[] };
  match: Match;
};

/** "Music festival" -> "music festival", but keep acronyms like "TEDx talk" or "AI summit". */
function lowerType(t: string) {
  return t.length > 1 && t[1] === t[1].toLowerCase() ? t[0].toLowerCase() + t.slice(1) : t;
}

function fmtDate(d?: Date | null) {
  return d ? d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : null;
}

/** Plain template pitch, used when AI is off (or fails). Facts only from our data. */
export function templatePitch({ event, brand, match }: Ctx): { subject: string; body: string } {
  const reasons = (match.reasons as string[]).filter((r) => !r.toLowerCase().includes("signed up")).slice(0, 2);
  const proof = brand.evidence.find((e) => e.date);
  const when = fmtDate(event.date);
  const sender = event.owner.name || "The organizing team";
  const org = event.owner.organization ? `, ${event.owner.organization}` : "";
  const lines = [
    `Hi ${brand.name} team,`,
    "",
    `I'm organizing ${event.name}, ${/^[aeiou]/i.test(event.type) ? "an" : "a"} ${lowerType(event.type)} in ${event.city}${when ? ` on ${when}` : ""}.` +
      (event.audienceSize ? ` We expect about ${event.audienceSize.toLocaleString("en-US")} people.` : "") +
      (event.demographics ? ` Our guests are mostly ${event.demographics.replace(/\.$/, "")}.` : ""),
    "",
    proof ? `I saw ${brand.name}'s recent work ("${proof.title}"), and I think our event is a natural next step.` : `I think ${brand.name} would be a great fit.`,
    ...(reasons.length ? ["", "Why it fits:", ...reasons.map((r) => `- ${r}`)] : []),
    ...(event.packages ? ["", `What we offer sponsors: ${event.packages}`] : []),
    ...(event.needs ? ["", `What we're looking for: ${event.needs}`] : []),
    "",
    "Would you be open to a quick call this week? Happy to send details.",
    "",
    "Thanks,",
    `${sender}${org}`,
  ];
  return { subject: `Sponsorship idea: ${event.name} in ${event.city}`, body: lines.join("\n") };
}

export async function draftPitch(ctx: Ctx): Promise<{ subject: string; body: string; aiUsed: boolean }> {
  if (features.ai) {
    const ai = await chatJSON<{ subject?: string; body?: string }>([
      {
        role: "system",
        content:
          "You write short, warm sponsorship pitch emails for event organizers. Rules: under 160 words. Plain text. " +
          "Use ONLY facts given to you. Never invent numbers, past sponsors, or results. Mention at most one recent brand activity, only if provided. " +
          "End with a simple ask for a short call. Sign with the organizer's name. Return JSON {\"subject\": string, \"body\": string}.",
      },
      {
        role: "user",
        content: JSON.stringify({
          event: {
            name: ctx.event.name,
            type: ctx.event.type,
            city: ctx.event.city,
            date: fmtDate(ctx.event.date),
            audienceSize: ctx.event.audienceSize,
            audience: ctx.event.demographics,
            about: ctx.event.description,
            sponsorPackages: ctx.event.packages,
            needs: ctx.event.needs,
          },
          organizer: { name: ctx.event.owner.name, organization: ctx.event.owner.organization },
          brand: { name: ctx.brand.name, industry: ctx.brand.industry, about: ctx.brand.description },
          whyItFits: ctx.match.reasons,
          recentActivity: ctx.brand.evidence.slice(0, 3).map((e) => ({ title: e.title, date: fmtDate(e.date), source: e.url })),
        }),
      },
    ]);
    if (ai?.subject && ai?.body) return { subject: ai.subject.slice(0, 200), body: ai.body.slice(0, 4000), aiUsed: true };
  }
  return { ...templatePitch(ctx), aiUsed: false };
}

/** Create a draft for a match (if none exists yet). Auto-approves if the organizer turned auto-send on. */
export async function createDraftForMatch(matchId: string): Promise<string | null> {
  const match = await db.match.findUnique({
    where: { id: matchId },
    include: {
      outreach: true,
      event: { include: { owner: true } },
      brand: { include: { evidence: { orderBy: { date: "desc" } } } },
    },
  });
  if (!match || match.outreach.length) return null;
  const { subject, body } = await draftPitch({ event: match.event, brand: match.brand, match });

  const globalAuto = (await db.setting.findUnique({ where: { key: "autoSendAllowed" } }))?.value !== "false";
  const canAuto =
    globalAuto && match.event.owner.autoSend && match.confidence !== "LOW" && Boolean(match.brand.contactEmail);

  const o = await db.outreach.create({
    data: {
      matchId,
      toEmail: match.brand.contactEmail,
      subject,
      body,
      status: canAuto ? "APPROVED" : "DRAFT",
    },
  });
  await logActivity({
    userId: match.event.ownerId,
    eventId: match.eventId,
    type: "outreach.drafted",
    message: canAuto
      ? `Pitch to ${match.brand.name} written and queued to send (auto-send is on).`
      : `Pitch to ${match.brand.name} is ready for your review.`,
  });
  if (canAuto) {
    const { enqueueJob } = await import("./jobs");
    await enqueueJob("SEND_OUTREACH", { outreachId: o.id });
  }
  return o.id;
}

/** Send one approved outreach email. Sample brands and dry-run mode never really send. */
export async function sendOutreach(outreachId: string): Promise<void> {
  const o = await db.outreach.findUnique({
    where: { id: outreachId },
    include: { match: { include: { brand: true, event: true } } },
  });
  if (!o) throw new Error("Outreach not found");
  if (o.status !== "APPROVED") return; // only approved emails go out
  const { brand, event } = o.match;
  const ownerId = event.ownerId;

  if (!o.toEmail) {
    await db.outreach.update({ where: { id: o.id }, data: { status: "DRAFT", error: "Add a contact email first." } });
    await logActivity({ userId: ownerId, eventId: event.id, type: "outreach.blocked", message: `Couldn't send to ${brand.name}: no contact email yet.` });
    return;
  }

  const limit = await getNumberSetting("dailySendLimit");
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const sentToday = await db.outreach.count({
    where: { status: { in: ["SENT", "REPLIED"] }, sentAt: { gte: since }, match: { event: { ownerId } } },
  });
  if (sentToday >= limit) {
    await db.outreach.update({ where: { id: o.id }, data: { error: `Daily limit of ${limit} emails reached. It will go out tomorrow.` } });
    throw new Error("RETRY_LATER");
  }

  const dryRun = brand.isSample || features.outreachDryRun;
  let providerId: string | null = null;
  try {
    if (!dryRun) {
      const res = await sendEmail({
        to: o.toEmail,
        subject: o.subject,
        text: o.body,
        replyTo: replyAddressFor(o.id),
        tags: { outreach: o.id },
      });
      providerId = res.id;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db.outreach.update({ where: { id: o.id }, data: { status: "FAILED", error: msg } });
    await logActivity({ userId: ownerId, eventId: event.id, type: "outreach.failed", message: `Email to ${brand.name} failed: ${msg}` });
    return;
  }

  await db.outreach.update({
    where: { id: o.id },
    data: { status: "SENT", sentAt: new Date(), providerId, dryRun, error: null },
  });
  if (o.match.stage === "SUGGESTED") await db.match.update({ where: { id: o.matchId }, data: { stage: "CONTACTED" } });
  await logActivity({
    userId: ownerId,
    eventId: event.id,
    type: "outreach.sent",
    message: dryRun
      ? `Test send to ${brand.name} (dry run${brand.isSample ? ", sample brand" : ""}). No real email went out.`
      : `Pitch sent to ${brand.name}.`,
  });
}
