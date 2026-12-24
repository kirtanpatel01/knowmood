import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db/index";
import { checkInReminder, pushSubscription } from "#/db/schema";
import { auth } from "#/lib/auth";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const DEFAULT_REMINDERS = {
  timezone: "UTC",
  morningEnabled: true,
  morningTime: "09:00",
  noonEnabled: true,
  noonTime: "13:00",
  eveningEnabled: true,
  eveningTime: "18:00",
  nightEnabled: true,
  nightTime: "22:00",
};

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
      timezone: z.string().min(1).optional(),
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

    const tz =
      data.timezone && isValidTimezone(data.timezone)
        ? data.timezone
        : DEFAULT_REMINDERS.timezone;

    await db
      .insert(checkInReminder)
      .values({
        userId: currentUser.id,
        ...DEFAULT_REMINDERS,
        timezone: tz,
      })
      .onConflictDoNothing({ target: checkInReminder.userId });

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

export const getCheckInReminders = createServerFn({ method: "GET" }).handler(
  async () => {
    const currentUser = await requireSession();
    const [row] = await db
      .select({
        timezone: checkInReminder.timezone,
        morningEnabled: checkInReminder.morningEnabled,
        morningTime: checkInReminder.morningTime,
        noonEnabled: checkInReminder.noonEnabled,
        noonTime: checkInReminder.noonTime,
        eveningEnabled: checkInReminder.eveningEnabled,
        eveningTime: checkInReminder.eveningTime,
        nightEnabled: checkInReminder.nightEnabled,
        nightTime: checkInReminder.nightTime,
      })
      .from(checkInReminder)
      .where(eq(checkInReminder.userId, currentUser.id));

    return row ?? DEFAULT_REMINDERS;
  }
);

export const saveCheckInReminders = createServerFn({ method: "POST" })
  .validator(
    z.object({
      timezone: z
        .string()
        .min(1)
        .refine(isValidTimezone, "Invalid timezone"),
      morningEnabled: z.boolean(),
      morningTime: z.string().regex(TIME_PATTERN, "Invalid morning time"),
      noonEnabled: z.boolean(),
      noonTime: z.string().regex(TIME_PATTERN, "Invalid noon time"),
      eveningEnabled: z.boolean(),
      eveningTime: z.string().regex(TIME_PATTERN, "Invalid evening time"),
      nightEnabled: z.boolean(),
      nightTime: z.string().regex(TIME_PATTERN, "Invalid night time"),
    })
  )
  .handler(async ({ data }) => {
    const currentUser = await requireSession();
    const now = new Date();

    const [saved] = await db
      .insert(checkInReminder)
      .values({
        userId: currentUser.id,
        ...data,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: checkInReminder.userId,
        set: {
          ...data,
          updatedAt: now,
        },
      })
      .returning({
        timezone: checkInReminder.timezone,
        morningEnabled: checkInReminder.morningEnabled,
        morningTime: checkInReminder.morningTime,
        noonEnabled: checkInReminder.noonEnabled,
        noonTime: checkInReminder.noonTime,
        eveningEnabled: checkInReminder.eveningEnabled,
        eveningTime: checkInReminder.eveningTime,
        nightEnabled: checkInReminder.nightEnabled,
        nightTime: checkInReminder.nightTime,
      });

    return saved;
  });
