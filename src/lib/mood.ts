import { and, eq, lt, or } from "drizzle-orm";
import { db } from "#/db/index";
import { bond, moodHistory, notification, user } from "#/db/schema";
import { sendPushToUser } from "#/lib/push";

export const VALID_MOODS = [
  "happy",
  "sad",
  "angry",
  "bored",
  "dancing",
  "sleepy",
  "tired",
] as const;
export type ValidMood = (typeof VALID_MOODS)[number];

const MOOD_ICONS: Record<ValidMood, string> = {
  happy: "/moods/happy.webp",
  sad: "/moods/sad.webp",
  angry: "/moods/angry.webp",
  bored: "/moods/bored.webp",
  dancing: "/moods/dancing.webp",
  sleepy: "/moods/sleepy.webp",
  tired: "/moods/tired.webp",
};

/**
 * Normalizes a raw mood string (e.g. from Siri dictation or URL params)
 * into a supported mood, or returns null if invalid.
 */
export function parseMood(raw: unknown): ValidMood | null {
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toLowerCase();
  return (VALID_MOODS as readonly string[]).includes(normalized)
    ? (normalized as ValidMood)
    : null;
}

/**
 * Updates a user's current mood, records 24h mood history, and notifies
 * their active bond partner in-app and via Web Push.
 */
export async function setUserMood(
  userId: string,
  userName: string,
  nextMood: ValidMood
) {
  await db
    .update(user)
    .set({ mood: nextMood, updatedAt: new Date() })
    .where(eq(user.id, userId));

  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await db.delete(moodHistory).where(lt(moodHistory.createdAt, cutoff));
  await db.insert(moodHistory).values({
    userId,
    mood: nextMood,
  });

  const [activeBond] = await db
    .select()
    .from(bond)
    .where(
      and(
        eq(bond.status, "accepted"),
        or(eq(bond.requesterId, userId), eq(bond.receiverId, userId))
      )
    );

  if (activeBond) {
    const partnerId =
      activeBond.requesterId === userId
        ? activeBond.receiverId
        : activeBond.requesterId;
    const formatted = nextMood.charAt(0).toUpperCase() + nextMood.slice(1);
    const message = `${userName} is now feeling ${formatted}`;
    await db.insert(notification).values({
      userId: partnerId,
      type: "mood_changed",
      message,
    });
    try {
      await sendPushToUser(partnerId, {
        title: message,
        body: "",
        url: "/space",
        icon: MOOD_ICONS[nextMood] ?? "/logo.svg",
      });
    } catch (err) {
      console.error("Push notification failed:", err);
    }
  }
}
