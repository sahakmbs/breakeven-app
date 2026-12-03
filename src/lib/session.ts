import { redirect } from "next/navigation";
import type { User } from "@prisma/client";
import { auth } from "@/auth";
import { db } from "./db";
import { adminEmails } from "./config";

/** The signed-in user (fresh from the database), or null. Promotes ADMIN_EMAILS to admin. */
export async function getCurrentUser(): Promise<User | null> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  let user = await db.user.findUnique({ where: { id } });
  if (user && user.role !== "ADMIN" && adminEmails().includes(user.email.toLowerCase())) {
    user = await db.user.update({ where: { id }, data: { role: "ADMIN" } });
  }
  return user;
}

export async function requireUser(next = "/dashboard"): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN") redirect("/dashboard");
  return user;
}
