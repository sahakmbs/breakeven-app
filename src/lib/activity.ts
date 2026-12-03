import { db } from "./db";

/** Record something that happened. It shows up in the live feed within seconds. */
export async function logActivity(input: {
  userId?: string | null;
  eventId?: string | null;
  type: string;
  message: string;
}) {
  try {
    await db.activityEvent.create({
      data: {
        userId: input.userId ?? null,
        eventId: input.eventId ?? null,
        type: input.type,
        message: input.message.slice(0, 500),
      },
    });
  } catch (err) {
    console.error("[activity] failed to log", err);
  }
}
