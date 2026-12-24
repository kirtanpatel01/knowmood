import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";
import { db } from "#/db/index";
import { feedback } from "#/db/schema";
import { auth } from "#/lib/auth";

async function requireSession() {
  const headers = getRequestHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session?.user) throw new Error("Unauthorized");
  return session.user;
}

export const submitFeedback = createServerFn({ method: "POST" })
  .validator(
    z.object({
      message: z
        .string()
        .trim()
        .min(3, "Feedback must be at least 3 characters")
        .max(1000, "Feedback must be at most 1000 characters"),
    })
  )
  .handler(async ({ data }) => {
    const currentUser = await requireSession();

    await db.insert(feedback).values({
      userId: currentUser.id,
      message: data.message,
    });

    return { ok: true };
  });
