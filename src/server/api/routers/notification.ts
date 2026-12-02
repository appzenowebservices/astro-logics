import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { db } from "~/server/db";

export const notificationRouter = createTRPCRouter({
  /** Latest notifications for the signed-in member with an unread count. */
  list: protectedProcedure
    .input(
      z
        .object({ limit: z.number().int().min(1).max(50).default(20) })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [notifications, unreadCount] = await Promise.all([
        db.notification.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          take: input?.limit ?? 20,
        }),
        db.notification.count({ where: { userId, read: false } }),
      ]);

      return { notifications, unreadCount };
    }),

  markRead: protectedProcedure
    .input(z.object({ id: z.string().optional(), all: z.boolean().optional() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      if (input.all) {
        await db.notification.updateMany({
          where: { userId, read: false },
          data: { read: true },
        });
        return { success: true };
      }

      if (input.id) {
        await db.notification.updateMany({
          where: { id: input.id, userId },
          data: { read: true },
        });
      }

      return { success: true };
    }),
});
