"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { DealStage } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/session";
import { enqueueJob, processJobs } from "@/lib/jobs";
import { logActivity } from "@/lib/activity";
import { createDraftForMatch } from "@/lib/outreach";
import { SETTING_DEFAULTS, type SettingKey } from "@/lib/settings";
import { signOut } from "@/auth";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const int = (f: FormData, k: string) => {
  const v = str(f, k);
  if (!v) return null;
  const n = parseInt(v.replace(/[^0-9]/g, ""), 10);
  return Number.isFinite(n) ? n : null;
};
const list = (f: FormData, k: string) =>
  (str(f, k) || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);

/** Run queued jobs right after the response is sent (works on Vercel serverless). */
function kickJobs() {
  after(async () => {
    try {
      await processJobs({ limit: 5 });
    } catch (err) {
      console.error("[jobs] after() failed", err);
    }
  });
}

// ---------- Events ----------

const EventSchema = z.object({
  name: z.string().min(2).max(140),
  type: z.string().min(2).max(100),
  city: z.string().min(2).max(100),
});

export async function createEvent(formData: FormData) {
  const user = await requireUser("/dashboard/events/new");
  const parsed = EventSchema.safeParse({ name: str(formData, "name"), type: str(formData, "type"), city: str(formData, "city") });
  if (!parsed.success) redirect("/dashboard/events/new?error=1");
  const dateStr = str(formData, "date");
  const event = await db.event.create({
    data: {
      ownerId: user.id,
      ...parsed.data,
      date: dateStr ? new Date(dateStr) : null,
      audienceSize: int(formData, "audienceSize"),
      demographics: str(formData, "demographics"),
      description: str(formData, "description"),
      needs: str(formData, "needs"),
      packages: str(formData, "packages"),
      budgetGoal: int(formData, "budgetGoal"),
      status: "RESEARCHING",
    },
  });
  await logActivity({ userId: user.id, eventId: event.id, type: "event.created", message: `You added ${event.name}.` });
  await enqueueJob("RESEARCH", { eventId: event.id });
  kickJobs();
  redirect(`/dashboard/events/${event.id}?new=1`);
}

async function ownEvent(eventId: string) {
  const user = await requireUser();
  const event = await db.event.findUnique({ where: { id: eventId } });
  if (!event || (event.ownerId !== user.id && user.role !== "ADMIN")) throw new Error("Not found");
  return { user, event };
}

export async function rerunResearch(formData: FormData) {
  const eventId = String(formData.get("eventId"));
  const { event } = await ownEvent(eventId);
  await db.event.update({ where: { id: event.id }, data: { status: "RESEARCHING" } });
  await enqueueJob("RESEARCH", { eventId: event.id });
  kickJobs();
  revalidatePath(`/dashboard/events/${event.id}`);
}

export async function answerQuestions(formData: FormData) {
  const eventId = String(formData.get("eventId"));
  const { event } = await ownEvent(eventId);
  const qs = await db.clarifyingQuestion.findMany({ where: { eventId, answer: null } });
  let answered = 0;
  for (const q of qs) {
    const a = str(formData, `q_${q.id}`);
    if (a) {
      await db.clarifyingQuestion.update({ where: { id: q.id }, data: { answer: a.slice(0, 1000) } });
      answered++;
    }
  }
  if (answered) {
    await db.event.update({ where: { id: event.id }, data: { status: "RESEARCHING" } });
    await enqueueJob("RESEARCH", { eventId: event.id });
    kickJobs();
  }
  revalidatePath(`/dashboard/events/${event.id}`);
}

export async function deleteEvent(formData: FormData) {
  const { event } = await ownEvent(String(formData.get("eventId")));
  await db.event.delete({ where: { id: event.id } });
  redirect("/dashboard");
}

// ---------- Matches & outreach ----------

async function ownMatch(matchId: string) {
  const user = await requireUser();
  const match = await db.match.findUnique({ where: { id: matchId }, include: { event: true, brand: true } });
  if (!match || (match.event.ownerId !== user.id && user.role !== "ADMIN")) throw new Error("Not found");
  return { user, match };
}

export async function draftForMatch(formData: FormData) {
  const { match } = await ownMatch(String(formData.get("matchId")));
  await createDraftForMatch(match.id);
  revalidatePath("/dashboard/outreach");
  redirect("/dashboard/outreach");
}

export async function dismissMatch(formData: FormData) {
  const { match } = await ownMatch(String(formData.get("matchId")));
  await db.match.update({ where: { id: match.id }, data: { dismissed: !match.dismissed } });
  revalidatePath(`/dashboard/events/${match.eventId}`);
}

const STAGES: DealStage[] = ["SUGGESTED", "CONTACTED", "REPLIED", "NEGOTIATING", "WON", "LOST"];

export async function moveDeal(formData: FormData) {
  const { user, match } = await ownMatch(String(formData.get("matchId")));
  const stage = String(formData.get("stage")) as DealStage;
  if (!STAGES.includes(stage)) throw new Error("Bad stage");
  await db.match.update({ where: { id: match.id }, data: { stage } });
  await logActivity({ userId: user.id, eventId: match.eventId, type: "deal.moved", message: `${match.brand.name} moved to ${stage.toLowerCase()}.` });
  revalidatePath("/dashboard/deals");
}

async function ownOutreach(outreachId: string) {
  const user = await requireUser();
  const o = await db.outreach.findUnique({ where: { id: outreachId }, include: { match: { include: { event: true, brand: true } } } });
  if (!o || (o.match.event.ownerId !== user.id && user.role !== "ADMIN")) throw new Error("Not found");
  return { user, o };
}

export async function saveOutreach(formData: FormData) {
  const { o } = await ownOutreach(String(formData.get("outreachId")));
  if (o.status === "SENT" || o.status === "REPLIED") return;
  const toEmail = str(formData, "toEmail");
  if (toEmail && !z.string().email().safeParse(toEmail).success) throw new Error("That email address doesn't look right.");
  await db.outreach.update({
    where: { id: o.id },
    data: {
      subject: (str(formData, "subject") || o.subject).slice(0, 200),
      body: (str(formData, "body") || o.body).slice(0, 8000),
      toEmail: toEmail ?? o.toEmail,
      error: null,
    },
  });
  const intent = String(formData.get("intent") || "save");
  if (intent === "send") {
    await db.outreach.update({ where: { id: o.id }, data: { status: "APPROVED" } });
    await enqueueJob("SEND_OUTREACH", { outreachId: o.id });
    await logActivity({ userId: o.match.event.ownerId, eventId: o.match.eventId, type: "outreach.approved", message: `You approved the pitch to ${o.match.brand.name}. Sending now.` });
    kickJobs();
  }
  revalidatePath("/dashboard/outreach");
}

export async function discardOutreach(formData: FormData) {
  const { o } = await ownOutreach(String(formData.get("outreachId")));
  if (o.status === "DRAFT" || o.status === "FAILED") await db.outreach.delete({ where: { id: o.id } });
  revalidatePath("/dashboard/outreach");
}

// ---------- Settings ----------

export async function saveOrganizerSettings(formData: FormData) {
  const user = await requireUser();
  await db.user.update({
    where: { id: user.id },
    data: {
      name: str(formData, "name"),
      organization: str(formData, "organization"),
      autoSend: formData.get("autoSend") === "on",
    },
  });
  revalidatePath("/dashboard/settings");
  redirect("/dashboard/settings?saved=1");
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

// ---------- Brands ----------

export async function applyAsBrand(formData: FormData) {
  const user = await requireUser("/brand/apply");
  const name = str(formData, "name");
  const contactEmail = str(formData, "contactEmail") || user.email;
  if (!name) redirect("/brand/apply?error=1");
  const existing = await db.brand.findFirst({ where: { ownerUserId: user.id } });
  const data = {
    name: name!.slice(0, 120),
    website: str(formData, "website"),
    industry: str(formData, "industry"),
    description: str(formData, "description"),
    targetAudience: str(formData, "targetAudience"),
    regions: list(formData, "regions"),
    interests: list(formData, "interests").map((s) => s.toLowerCase()),
    budgetRange: str(formData, "budgetRange"),
    contactEmail,
  };
  if (existing) {
    await db.brand.update({ where: { id: existing.id }, data });
  } else {
    await db.brand.create({ data: { ...data, source: "APPLICANT", status: "PENDING", ownerUserId: user.id } });
    if (user.role === "ORGANIZER") await db.user.update({ where: { id: user.id }, data: { role: "BRAND" } });
    await logActivity({ userId: null, type: "brand.applied", message: `${data.name} applied to join as a brand.` });
    await logActivity({ userId: user.id, type: "brand.applied", message: `Thanks! ${data.name}'s application is in review.` });
  }
  redirect("/brand?applied=1");
}

export async function brandInterested(formData: FormData) {
  const user = await requireUser("/brand");
  const match = await db.match.findUnique({ where: { id: String(formData.get("matchId")) }, include: { brand: true, event: true } });
  if (!match || match.brand.ownerUserId !== user.id) throw new Error("Not found");
  if (["SUGGESTED", "CONTACTED"].includes(match.stage)) await db.match.update({ where: { id: match.id }, data: { stage: "REPLIED" } });
  await logActivity({
    userId: match.event.ownerId,
    eventId: match.eventId,
    type: "brand.interested",
    message: `${match.brand.name} is interested in sponsoring ${match.event.name}! Reach them at ${match.brand.contactEmail ?? "their brand profile"}.`,
  });
  revalidatePath("/brand");
}

// ---------- Admin ----------

export async function reviewBrand(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("brandId"));
  const decision = String(formData.get("decision"));
  const status = decision === "approve" ? "ACTIVE" : "REJECTED";
  const brand = await db.brand.update({ where: { id }, data: { status } });
  if (brand.ownerUserId)
    await logActivity({
      userId: brand.ownerUserId,
      type: "brand.reviewed",
      message: status === "ACTIVE" ? `${brand.name} is approved. Matching events will show up in your portal.` : `${brand.name}'s application was not approved this time.`,
    });
  await logActivity({ userId: null, type: "brand.reviewed", message: `${brand.name} was ${status === "ACTIVE" ? "approved" : "rejected"}.` });
  revalidatePath("/admin/brands");
}

export async function setUserRole(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("userId"));
  const role = String(formData.get("role"));
  if (!["ORGANIZER", "BRAND", "ADMIN"].includes(role)) throw new Error("Bad role");
  if (id === admin.id && role !== "ADMIN") throw new Error("You can't remove your own admin access.");
  await db.user.update({ where: { id }, data: { role: role as "ORGANIZER" | "BRAND" | "ADMIN" } });
  revalidatePath("/admin/users");
}

export async function saveAdminSettings(formData: FormData) {
  await requireAdmin();
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    let value = formData.get(key);
    if (key === "autoSendAllowed") value = formData.get(key) === "on" ? "true" : "false";
    if (typeof value !== "string") continue;
    await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=1");
}

export async function runJobsNow() {
  await requireAdmin();
  await processJobs({ limit: 10 });
  revalidatePath("/admin");
}
