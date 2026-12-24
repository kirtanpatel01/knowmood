import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db/index";
import { user } from "#/db/schema";
import { auth } from "#/lib/auth";

export const getSessionUser = createServerFn({ method: "GET" }).handler(
  async () => {
    const headers = getRequestHeaders();
    const session = await auth.api.getSession({ headers });
    return session?.user ?? null;
  }
);

export const updateProfile = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: z.string().trim().min(2, "Name must be at least 2 characters"),
      username: z
        .string()
        .trim()
        .min(3, "Username must be at least 3 characters")
        .max(30, "Username must be at most 30 characters")
        .regex(/^[a-zA-Z0-9_.]+$/, "Invalid username"),
      email: z.string().trim().email("Invalid email"),
    })
  )
  .handler(async ({ data }) => {
    const headers = getRequestHeaders();
    const session = await auth.api.getSession({ headers });
    if (!session?.user) {
      throw new Error("Unauthorized");
    }

    await db
      .update(user)
      .set({
        name: data.name,
        username: data.username,
        displayUsername: data.username,
        email: data.email,
        updatedAt: new Date(),
      })
      .where(eq(user.id, session.user.id));

    return { ok: true };
  });
