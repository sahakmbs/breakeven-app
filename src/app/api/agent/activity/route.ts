import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAgentRequest, unauthorized } from "@/lib/agent";

export const dynamic = "force-dynamic";

/**
 * GET /api/agent/activity?since=ISO&limit=100
 * Monitoring feed for the external agent: all activity (admin scope), plus new signups,
 * new events, brand replies, and approved pitches since `since` (default: last 24 hours).
 */
export async function GET(req: Request) {
  if (!isAgentRequest(req)) return unauthorized();
  const url = new URL(req.url);
  const sinceParam = url.searchParams.get("since");
  const since = sinceParam ? new Date(sinceParam) : new Date(Date.now() - 24 * 3600 * 1000);
  if (Number.isNaN(since.getTime())) return NextResponse.json({ error: "since must be an ISO date" }, { status: 400 });
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit")) || 100));
  const now = new Date();

  const [activity, signups, events, replies, approvals] = await Promise.all([
    db.activityEvent.findMany({
      where: { createdAt: { gt: since } },
      orderBy: { createdAt: "asc" },
      take: limit,
      include: {
        user: { select: { id: true, email: true, name: true } },
        event: { select: { id: true, name: true } },
      },
    }),
    db.user.findMany({
      where: { createdAt: { gt: since } },
      orderBy: { createdAt: "asc" },
      take: limit,
      select: { id: true, email: true, name: true, role: true, organization: true, createdAt: true },
    }),
    db.event.findMany({
      where: { createdAt: { gt: since } },
      orderBy: { createdAt: "asc" },
      take: limit,
      select: { id: true, name: true, type: true, city: true, status: true, createdAt: true, owner: { select: { email: true } } },
    }),
    db.inboundMessage.findMany({
      where: { receivedAt: { gt: since } },
      orderBy: { receivedAt: "asc" },
      take: limit,
      include: {
        outreach: {
          select: { id: true, subject: true, match: { select: { id: true, eventId: true, brand: { select: { name: true } }, event: { select: { name: true } } } } },
        },
      },
    }),
    db.outreach.findMany({
      where: { status: { in: ["APPROVED", "SENT", "REPLIED"] }, updatedAt: { gt: since } },
      orderBy: { updatedAt: "asc" },
      take: limit,
      select: {
        id: true,
        status: true,
        subject: true,
        toEmail: true,
        dryRun: true,
        sentAt: true,
        updatedAt: true,
        match: { select: { eventId: true, brand: { select: { name: true } }, event: { select: { name: true } } } },
      },
    }),
  ]);

  const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
  return NextResponse.json({
    since: since.toISOString(),
    now: now.toISOString(),
    activity: activity.map((a) => ({
      id: a.id,
      type: a.type,
      message: a.message,
      createdAt: a.createdAt.toISOString(),
      user: a.user,
      event: a.event,
    })),
    newSignups: signups.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() })),
    newEvents: events.map((e) => ({ ...e, createdAt: e.createdAt.toISOString() })),
    replies: replies.map((r) => ({
      id: r.id,
      fromEmail: r.fromEmail,
      subject: r.subject,
      text: r.text,
      receivedAt: r.receivedAt.toISOString(),
      outreachId: r.outreachId,
      brandName: r.outreach?.match.brand.name ?? null,
      eventId: r.outreach?.match.eventId ?? null,
      eventName: r.outreach?.match.event.name ?? null,
    })),
    approvedPitches: approvals.map((o) => ({
      id: o.id,
      status: o.status,
      subject: o.subject,
      toEmail: o.toEmail,
      dryRun: o.dryRun,
      sentAt: iso(o.sentAt),
      updatedAt: o.updatedAt.toISOString(),
      brandName: o.match.brand.name,
      eventId: o.match.eventId,
      eventName: o.match.event.name,
    })),
  });
}
