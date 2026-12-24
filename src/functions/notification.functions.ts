import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db/index";
import { notification } from "#/db/schema";
import { auth } from "#/lib/auth";

async function requireSession() {
  const headers = getRequestHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session?.user) throw new Error("Unauthorized");
  return session.user;
}

export const markNotificationsRead = createServerFn({ method: "POST" }).handler(
  async () => {
    const currentUser = await requireSession();

    await db
      .update(notification)
      .set({ read: true })
      .where(
        and(
          eq(notification.userId, currentUser.id),
          eq(notification.read, false)
        )
      );

    return { ok: true };
  }
);

export const deleteNotification = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession();

    await db
      .delete(notification)
      .where(
        and(
          eq(notification.id, data.id),
          eq(notification.userId, currentUser.id)
        )
      );

    return { ok: true };
  });

export const clearAllNotifications = createServerFn({ method: "POST" }).handler(
  async () => {
    const currentUser = await requireSession();

    await db
      .delete(notification)
      .where(eq(notification.userId, currentUser.id));

    return { ok: true };
  }
);
