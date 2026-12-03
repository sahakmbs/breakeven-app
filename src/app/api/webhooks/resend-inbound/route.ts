import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifySvix } from "@/lib/webhook";
import { getReceivedEmail, outreachIdFromAddress } from "@/lib/email";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

type ReceivedEvent = {
  type: string;
  data?: { email_id?: string; from?: string; to?: string[]; subject?: string };
};

/**
 * Resend inbound webhook (event: email.received).
 * Links a brand's reply to the pitch it answers, saves it, moves the deal to "Replied",
 * and posts to the live feed. See README > "Reply tracking".
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (secret) {
    if (!verifySvix(raw, req.headers, secret)) return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "RESEND_WEBHOOK_SECRET is not set" }, { status: 503 });
  }

  let evt: ReceivedEvent;
  try {
    evt = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
  if (evt.type !== "email.received" || !evt.data) return NextResponse.json({ ok: true, ignored: evt.type });

  const { email_id, from = "", to = [], subject } = evt.data;
  const fromEmail = (from.match(/<([^>]+)>/)?.[1] || from).trim().toLowerCase();

  if (email_id && (await db.inboundMessage.findUnique({ where: { providerId: email_id } }))) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  // 1) replies+<outreachId>@domain  2) most recent email we sent to this address
  let outreach = null;
  for (const addr of to) {
    const id = outreachIdFromAddress(addr);
    if (id) outreach = await db.outreach.findUnique({ where: { id }, include: { match: { include: { event: true, brand: true } } } });
    if (outreach) break;
  }
  if (!outreach && fromEmail) {
    outreach = await db.outreach.findFirst({
      where: { toEmail: { equals: fromEmail, mode: "insensitive" }, status: { in: ["SENT", "REPLIED"] } },
      orderBy: { sentAt: "desc" },
      include: { match: { include: { event: true, brand: true } } },
    });
  }

  const content = email_id ? await getReceivedEmail(email_id) : null;
  const text = content?.text || (content?.html ? content.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : null);

  await db.inboundMessage.create({
    data: {
      outreachId: outreach?.id ?? null,
      fromEmail: fromEmail || "unknown",
      toEmail: to.join(", ").slice(0, 500),
      subject: subject?.slice(0, 300),
      text: text?.slice(0, 20_000) ?? null,
      providerId: email_id ?? null,
    },
  });

  if (!outreach) {
    await logActivity({ userId: null, type: "inbound.unmatched", message: `Got an email from ${fromEmail} we couldn't link to a pitch.` });
    return NextResponse.json({ ok: true, matched: false });
  }

  await db.outreach.update({ where: { id: outreach.id }, data: { status: "REPLIED" } });
  if (["SUGGESTED", "CONTACTED"].includes(outreach.match.stage)) {
    await db.match.update({ where: { id: outreach.matchId }, data: { stage: "REPLIED" } });
  }
  await logActivity({
    userId: outreach.match.event.ownerId,
    eventId: outreach.match.eventId,
    type: "outreach.replied",
    message: `${outreach.match.brand.name} replied about ${outreach.match.event.name}! Check your outreach page.`,
  });
  return NextResponse.json({ ok: true, matched: true });
}
