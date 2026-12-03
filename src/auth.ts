import NextAuth from "next-auth";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/lib/db";
import { emailFrom } from "@/lib/config";
import { SITE_NAME } from "@/lib/site";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  trustHost: true,
  session: { strategy: "database" },
  pages: { signIn: "/signin", verifyRequest: "/signin/check-email" },
  providers: [
    Resend({
      apiKey: process.env.AUTH_RESEND_KEY,
      from: emailFrom(),
      async sendVerificationRequest({ identifier: to, url, provider }) {
        if (!provider.apiKey) {
          // Local testing without Resend: print the magic link instead of emailing it.
          console.log(`\n[auth] Sign-in link for ${to}:\n${url}\n`);
          return;
        }
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${provider.apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: provider.from,
            to,
            subject: `Your sign-in link for ${SITE_NAME}`,
            text: `Click to sign in to ${SITE_NAME}:\n\n${url}\n\nThis link works once and expires in 24 hours. If you didn't ask for it, ignore this email.`,
            html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px"><h2 style="margin:0 0 12px">Sign in to ${SITE_NAME}</h2><p>Click the button to sign in. The link works once and expires in 24 hours.</p><p><a href="${url}" style="display:inline-block;background:#0f766e;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Sign in</a></p><p style="color:#666;font-size:13px">Didn't ask for this? You can ignore this email.</p></div>`,
          }),
        });
        if (!res.ok) throw new Error("Resend error: " + (await res.text()));
      },
    }),
  ],
  callbacks: {
    session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        (session.user as { role?: string }).role = (user as { role?: string }).role;
      }
      return session;
    },
  },
});
