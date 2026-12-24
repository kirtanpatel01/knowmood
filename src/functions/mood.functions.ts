import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, desc, eq, gte, lt, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db/index";
import { bond, moodHistory, moodToken, user } from "#/db/schema";
import { auth } from "#/lib/auth";
import { setUserMood, VALID_MOODS } from "#/lib/mood";

async function requireSession() {
  const headers = getRequestHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session?.user) throw new Error("Unauthorized");
  return session.user;
}

function createRandomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const updateMood = createServerFn({ method: "POST" })
  .validator(z.object({ mood: z.enum(VALID_MOODS) }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession();
    await setUserMood(currentUser.id, currentUser.name, data.mood);
    return { ok: true };
  });

export const getMoodToken = createServerFn({ method: "GET" }).handler(
  async () => {
    const currentUser = await requireSession();
    const [existing] = await db
      .select({
        token: moodToken.token,
        createdAt: moodToken.createdAt,
        lastUsedAt: moodToken.lastUsedAt,
      })
      .from(moodToken)
      .where(eq(moodToken.userId, currentUser.id));

    return existing ?? null;
  }
);

export const generateMoodToken = createServerFn({ method: "POST" }).handler(
  async () => {
    const currentUser = await requireSession();
    const token = createRandomToken();
    const now = new Date();

    const [saved] = await db
      .insert(moodToken)
      .values({
        userId: currentUser.id,
        token,
        createdAt: now,
        lastUsedAt: null,
      })
      .onConflictDoUpdate({
        target: moodToken.userId,
        set: {
          token,
          createdAt: now,
          lastUsedAt: null,
        },
      })
      .returning({
        token: moodToken.token,
        createdAt: moodToken.createdAt,
        lastUsedAt: moodToken.lastUsedAt,
      });

    return saved;
  }
);

export const revokeMoodToken = createServerFn({ method: "POST" }).handler(
  async () => {
    const currentUser = await requireSession();
    await db.delete(moodToken).where(eq(moodToken.userId, currentUser.id));
    return { ok: true };
  }
);

export const getPartnerMoodHistory = createServerFn({ method: "GET" }).handler(
  async () => {
    const currentUser = await requireSession();
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

    await db.delete(moodHistory).where(lt(moodHistory.createdAt, cutoff));

    const [activeBond] = await db
      .select()
      .from(bond)
      .where(
        and(
          eq(bond.status, "accepted"),
          or(
            eq(bond.requesterId, currentUser.id),
            eq(bond.receiverId, currentUser.id)
          )
        )
      );

    if (!activeBond) return { partner: null, history: [] };

    const partnerId =
      activeBond.requesterId === currentUser.id
        ? activeBond.receiverId
        : activeBond.requesterId;

    const [partner] = await db
      .select({ id: user.id, name: user.name, username: user.username })
      .from(user)
      .where(eq(user.id, partnerId));

    if (!partner) return { partner: null, history: [] };

    const history = await db
      .select({
        id: moodHistory.id,
        mood: moodHistory.mood,
        createdAt: moodHistory.createdAt,
      })
      .from(moodHistory)
      .where(
        and(
          eq(moodHistory.userId, partnerId),
          gte(moodHistory.createdAt, cutoff)
        )
      )
      .orderBy(desc(moodHistory.createdAt));

    return { partner, history };
  }
);
