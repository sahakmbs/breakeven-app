import type { Metadata } from "next";

export const metadata: Metadata = { title: "Check your email", robots: { index: false } };

export default function CheckEmailPage() {
  return (
    <section className="container-page flex justify-center py-16">
      <div className="card w-full max-w-md p-8 text-center">
        <div className="text-4xl" aria-hidden>📬</div>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Check your email</h1>
        <p className="mt-2 text-slate-600">We sent you a sign-in link. Click it to continue. It works once and expires in 24 hours.</p>
        <p className="mt-4 text-sm text-slate-500">Can&apos;t find it? Check your spam folder.</p>
      </div>
    </section>
  );
}
