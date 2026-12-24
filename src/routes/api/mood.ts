import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { db } from "#/db/index";
import { moodToken, user } from "#/db/schema";
import { parseMood, setUserMood, VALID_MOODS } from "#/lib/mood";

function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1].trim() : null;
}

async function handleMoodUpdate(
  rawToken: string | null,
  rawMood: unknown
): Promise<Response> {
  if (!rawToken) {
    return json(
      { ok: false, error: "Missing mood token." },
      { status: 401 }
    );
  }

  const parsedMood = parseMood(rawMood);
  if (!parsedMood) {
    return json(
      {
        ok: false,
        error: `Invalid mood. Supported moods: ${VALID_MOODS.join(", ")}.`,
      },
      { status: 400 }
    );
  }

  const [record] = await db
    .select({
      tokenId: moodToken.id,
      userId: user.id,
      userName: user.name,
    })
    .from(moodToken)
    .innerJoin(user, eq(moodToken.userId, user.id))
    .where(eq(moodToken.token, rawToken));

  if (!record) {
    return json(
      { ok: false, error: "Invalid or revoked mood token." },
      { status: 401 }
    );
  }

  const now = new Date();
  await Promise.all([
    setUserMood(record.userId, record.userName, parsedMood),
    db
      .update(moodToken)
      .set({ lastUsedAt: now })
      .where(eq(moodToken.id, record.tokenId)),
  ]);

  return json({
    ok: true,
    mood: parsedMood,
    updatedAt: now.toISOString(),
  });
}

export const Route = createFileRoute("/api/mood")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const token =
          extractBearerToken(request) ?? url.searchParams.get("token");
        const mood = url.searchParams.get("mood");
        return handleMoodUpdate(token, mood);
      },
      POST: async ({ request }) => {
        const url = new URL(request.url);
        let body: Record<string, unknown> = {};
        try {
          const text = await request.text();
          if (text.trim()) {
            body = JSON.parse(text) as Record<string, unknown>;
          }
        } catch {
          return json(
            { ok: false, error: "Invalid JSON request body." },
            { status: 400 }
          );
        }

        const token =
          extractBearerToken(request) ??
          (typeof body.token === "string" ? body.token : null) ??
          url.searchParams.get("token");
        const mood = body.mood ?? url.searchParams.get("mood");
        return handleMoodUpdate(token, mood);
      },
    },
  },
});
