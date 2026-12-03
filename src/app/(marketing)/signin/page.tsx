import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false }, alternates: { canonical: "/signin" } };
export const dynamic = "force-dynamic";

function safeNext(n?: string) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getCurrentUser()) redirect(next);

  async function sendLink(formData: FormData) {
    "use server";
    const email = String(formData.get("email") || "").trim().toLowerCase();
    if (!email.includes("@")) redirect(`/signin?error=email&next=${encodeURIComponent(next)}`);
    await signIn("resend", { email, redirectTo: next });
  }

  return (
    <section className="container-page flex justify-center py-16">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-2xl font-bold text-slate-900">Sign in or create an account</h1>
        <p className="mt-2 text-slate-600">Enter your email. We&apos;ll send you a link. No password needed.</p>
        {sp.error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">That didn&apos;t work. Check your email address and try again.</p>}
        <form action={sendLink} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" />
          </div>
          <button className="btn-primary w-full py-3" type="submit">Email me a sign-in link</button>
        </form>
        <p className="mt-4 text-xs text-slate-500">New here? The same link creates your account.</p>
      </div>
    </section>
  );
}
