import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db/index";
import { pushSubscription } from "#/db/schema";
import { auth } from "#/lib/auth";

async function requireSession() {
  const headers = getRequestHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session?.user) throw new Error("Unauthorized");
  return session.user;
}

export const getVapidPublicKey = createServerFn({ method: "GET" }).handler(
  async () => {
    return process.env.VAPID_PUBLIC_KEY?.trim() ?? null;
  }
);

export const savePushSubscription = createServerFn({ method: "POST" })
  .validator(
    z.object({
      endpoint: z.string().url(),
      keys: z.object({
        p256dh: z.string().min(1),
        auth: z.string().min(1),
      }),
    })
  )
  .handler(async ({ data }) => {
    const currentUser = await requireSession();

    await db
      .insert(pushSubscription)
      .values({
        userId: currentUser.id,
        endpoint: data.endpoint,
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
      })
      .onConflictDoUpdate({
        target: pushSubscription.endpoint,
        set: {
          userId: currentUser.id,
          p256dh: data.keys.p256dh,
          auth: data.keys.auth,
        },
      });

    return { ok: true };
  });

export const deletePushSubscription = createServerFn({ method: "POST" })
  .validator(z.object({ endpoint: z.string().url() }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession();

    await db
      .delete(pushSubscription)
      .where(
        and(
          eq(pushSubscription.userId, currentUser.id),
          eq(pushSubscription.endpoint, data.endpoint)
        )
      );

    return { ok: true };
  });
