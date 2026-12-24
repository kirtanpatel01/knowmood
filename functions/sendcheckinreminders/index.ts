import { attachDatabasePool } from "@neon/functions";
import { parseTriggerDelivery } from "@neon/functions/triggers";
import { Hono } from "hono";
import { Pool } from "pg";
import * as webpush from "web-push";

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const FIFTY_MINUTES_MS = 50 * 60 * 1000;

interface ReminderRow {
  reminder_id: number;
  user_id: string;
  timezone: string;
  morning_enabled: boolean;
  morning_time: string;
  noon_enabled: boolean;
  noon_time: string;
  evening_enabled: boolean;
  evening_time: string;
  night_enabled: boolean;
  night_time: string;
  last_sent_at: Date | null;
  last_mood_at: Date | null;
}

interface PushSubRow {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
}

let pool: Pool | undefined;
function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL?.replace(
        "sslmode=require",
        "sslmode=verify-full"
      ),
      max: 3,
    });
    attachDatabasePool(pool);
  }
  return pool;
}

function getLocalHour(date: Date, timezone: string): number {
  let tz = timezone;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
  } catch {
    tz = "UTC";
  }
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return Number.parseInt(formatted, 10);
}

function parseHour(timeStr: string): number {
  const [hourPart] = timeStr.split(":");
  return Number.parseInt(hourPart ?? "0", 10);
}

function findMatchingSlot(row: ReminderRow, localHour: number): string | null {
  const slots: Array<{ name: string; enabled: boolean; time: string }> = [
    { name: "morning", enabled: row.morning_enabled, time: row.morning_time },
    { name: "noon", enabled: row.noon_enabled, time: row.noon_time },
    { name: "evening", enabled: row.evening_enabled, time: row.evening_time },
    { name: "night", enabled: row.night_enabled, time: row.night_time },
  ];

  for (const slot of slots) {
    if (slot.enabled && parseHour(slot.time) === localHour) {
      return slot.name;
    }
  }
  return null;
}

async function processDueReminders(scheduledAt: Date) {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:noreply@knowmood.app";

  if (!publicKey || !privateKey) {
    return {
      status: "skipped",
      reason: "VAPID keys are not configured.",
    };
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  const dbPool = getPool();
  const { rows } = await dbPool.query<ReminderRow>(`
    SELECT
      r.id AS reminder_id,
      r.user_id,
      r.timezone,
      r.morning_enabled, r.morning_time,
      r.noon_enabled, r.noon_time,
      r.evening_enabled, r.evening_time,
      r.night_enabled, r.night_time,
      r.last_sent_at,
      (
        SELECT MAX(mh.created_at)
        FROM mood_history mh
        WHERE mh.user_id = r.user_id
      ) AS last_mood_at
    FROM check_in_reminder r
    WHERE EXISTS (
      SELECT 1 FROM push_subscription ps WHERE ps.user_id = r.user_id
    )
  `);

  const nowMs = scheduledAt.getTime();
  let sentCount = 0;
  let skippedRecentMood = 0;
  let skippedAlreadySent = 0;

  for (const row of rows) {
    const localHour = getLocalHour(scheduledAt, row.timezone);
    const matchedSlot = findMatchingSlot(row, localHour);
    if (!matchedSlot) continue;

    if (
      row.last_sent_at &&
      nowMs - new Date(row.last_sent_at).getTime() < FIFTY_MINUTES_MS
    ) {
      skippedAlreadySent += 1;
      continue;
    }

    if (
      row.last_mood_at &&
      nowMs - new Date(row.last_mood_at).getTime() < TWO_HOURS_MS
    ) {
      skippedRecentMood += 1;
      continue;
    }

    const { rows: subs } = await dbPool.query<PushSubRow>(
      "SELECT id, endpoint, p256dh, auth FROM push_subscription WHERE user_id = $1",
      [row.user_id]
    );

    const payload = JSON.stringify({
      title: "Quick check-in",
      body: `How are you feeling this ${matchedSlot}?`,
      url: "/space",
      icon: "/logo.svg",
    });

    let deliveredToUser = false;
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload
          );
          deliveredToUser = true;
        } catch (err: unknown) {
          const status =
            typeof err === "object" && err !== null && "statusCode" in err
              ? (err as { statusCode?: number }).statusCode
              : undefined;
          if (status === 404 || status === 410) {
            await dbPool.query("DELETE FROM push_subscription WHERE id = $1", [
              sub.id,
            ]);
          }
        }
      })
    );

    if (deliveredToUser) {
      sentCount += 1;
      await dbPool.query(
        "UPDATE check_in_reminder SET last_sent_at = $1 WHERE id = $2",
        [scheduledAt, row.reminder_id]
      );
    }
  }

  return {
    status: "ok",
    checked: rows.length,
    sent: sentCount,
    skippedRecentMood,
    skippedAlreadySent,
  };
}

const app = new Hono({
  getPath: (request) => new URL(request.url).pathname.replace(/\/{2,}/g, "/"),
});

app.get("/", (c) =>
  c.json({
    name: "Gentle check-in push reminders",
    routes: {
      "GET /": "Health and route index.",
      "POST /cron": "Neon schedule trigger endpoint (runs hourly).",
    },
  })
);

app.post("/cron", async (c) => {
  const parsed = await parseTriggerDelivery(c.req.raw);
  if (!parsed.ok) {
    return c.json(
      { error: parsed.error },
      parsed.error === "invalid_body" ? 400 : 401
    );
  }
  if (parsed.invocation.type !== "schedule") {
    return c.json(
      { error: "This route only handles schedule triggers" },
      400
    );
  }

  const scheduledAt = parsed.invocation.data.scheduledAt
    ? new Date(parsed.invocation.data.scheduledAt)
    : new Date();

  try {
    return c.json(await processDueReminders(scheduledAt));
  } catch (error) {
    console.error("[sendcheckinreminders] failed:", error);
    return c.json({ error: "Failed to process check-in reminders" }, 502);
  }
});

export default app;
