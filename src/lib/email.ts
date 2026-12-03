import { emailFrom } from "./config";

/** Build a per-outreach reply address, e.g. replies+abc123@yourname.resend.app */
export function replyAddressFor(outreachId: string): string | undefined {
  const base = process.env.INBOUND_REPLY_ADDRESS;
  if (!base || !base.includes("@")) return undefined;
  const [local, domain] = base.split("@");
  return `${local}+${outreachId}@${domain}`;
}

/** Pull an outreach id back out of an address like replies+abc123@domain. */
export function outreachIdFromAddress(addr: string): string | null {
  const m = addr.toLowerCase().match(/\+([a-z0-9]+)@/);
  return m ? m[1] : null;
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  tags?: Record<string, string>;
}): Promise<{ id: string }> {
  const key = process.env.AUTH_RESEND_KEY;
  if (!key) throw new Error("Email is not set up (AUTH_RESEND_KEY is missing).");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      from: emailFrom(),
      to: [input.to],
      subject: input.subject,
      text: input.text,
      reply_to: input.replyTo,
      tags: input.tags ? Object.entries(input.tags).map(([name, value]) => ({ name, value })) : undefined,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Resend error ${res.status}: ${data?.message ?? "unknown"}`);
  return { id: data.id };
}

/** Fetch the body of an inbound email (webhooks only carry metadata). */
export async function getReceivedEmail(emailId: string): Promise<{ text?: string | null; html?: string | null } | null> {
  const key = process.env.AUTH_RESEND_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
