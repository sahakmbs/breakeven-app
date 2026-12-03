import type { Prisma } from "@prisma/client";
import { db } from "./db";

export type FeedScope = { userId: string; all: boolean };

export function feedWhere(scope: FeedScope, since?: Date): Prisma.ActivityEventWhereInput {
  return {
    ...(scope.all ? {} : { userId: scope.userId }),
    ...(since ? { createdAt: { gt: since } } : {}),
  };
}

export async function getFeed(scope: FeedScope, limit = 20, since?: Date) {
  const rows = await db.activityEvent.findMany({
    where: feedWhere(scope, since),
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map((r) => ({ id: r.id, type: r.type, message: r.message, createdAt: r.createdAt.toISOString() }));
}
