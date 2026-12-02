import { db } from "~/server/db";

export interface NotificationInput {
  userId: string;
  kind: "ingress" | "aspect" | "panchang" | "temporal" | "system";
  title: string;
  body: string;
  dedupeKey?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Idempotent notification writer: the daily loop can be retried without
 * duplicating the same ingress/aspect/panchang event.
 */
export async function createNotification(input: NotificationInput) {
  if (input.dedupeKey) {
    const existing = await db.notification.findFirst({
      where: { userId: input.userId, dedupeKey: input.dedupeKey },
      select: { id: true },
    });
    if (existing) return existing;
  }

  return db.notification.create({
    data: {
      userId: input.userId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      dedupeKey: input.dedupeKey,
      metadata: input.metadata,
    },
  });
}
