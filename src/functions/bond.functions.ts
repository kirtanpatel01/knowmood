import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, eq, ne, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db/index";
import { bond, notification, user } from "#/db/schema";
import { auth } from "#/lib/auth";

async function requireSession() {
  const headers = getRequestHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session?.user) {
    throw new Error("Unauthorized");
  }
  return session.user;
}

export const getSpaceBondData = createServerFn({ method: "GET" }).handler(
  async () => {
    const currentUser = await requireSession();

    const allBonds = await db.select().from(bond);
    const allUsers = await db
      .select({
        id: user.id,
        name: user.name,
        username: user.username,
        mood: user.mood,
      })
      .from(user)
      .where(ne(user.id, currentUser.id));

    const [me] = await db
      .select({ mood: user.mood })
      .from(user)
      .where(eq(user.id, currentUser.id));

    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const exclusiveLockedUserIds = new Set<string>();
    for (const b of allBonds) {
      if (b.status === "accepted" && b.exclusive) {
        exclusiveLockedUserIds.add(b.receiverId);
      }
    }

    const activeBonds = allBonds
      .filter(
        (b) =>
          b.status === "accepted" &&
          (b.requesterId === currentUser.id || b.receiverId === currentUser.id)
      )
      .map((b) => {
        const partnerId =
          b.requesterId === currentUser.id ? b.receiverId : b.requesterId;
        const partner = userMap.get(partnerId) ?? null;
        return {
          bondId: b.id,
          exclusive: b.exclusive,
          isLockedByPartner: b.exclusive && b.receiverId === currentUser.id,
          partner: partner
            ? {
                ...partner,
                isExclusiveLocked: exclusiveLockedUserIds.has(partner.id),
              }
            : null,
        };
      });

    const activeBond = activeBonds[0] ?? null;

    const outgoingRequests = allBonds
      .filter((b) => b.status === "pending" && b.requesterId === currentUser.id)
      .map((b) => {
        const receiver = userMap.get(b.receiverId) ?? null;
        return {
          bondId: b.id,
          exclusive: b.exclusive,
          receiver: receiver
            ? {
                ...receiver,
                isExclusiveLocked: exclusiveLockedUserIds.has(receiver.id),
              }
            : null,
        };
      });

    const outgoingRequest = outgoingRequests[0] ?? null;

    const incomingRequests = allBonds
      .filter((b) => b.status === "pending" && b.receiverId === currentUser.id)
      .map((b) => {
        const requester = userMap.get(b.requesterId) ?? null;
        return {
          bondId: b.id,
          exclusive: b.exclusive,
          requester: requester
            ? {
                ...requester,
                isExclusiveLocked: exclusiveLockedUserIds.has(requester.id),
              }
            : null,
        };
      })
      .filter(
        (
          r
        ): r is {
          bondId: number;
          exclusive: boolean;
          requester: NonNullable<typeof r.requester>;
        } => Boolean(r.requester)
      );

    const connectedUserIds = new Set<string>();
    for (const b of allBonds) {
      if (
        b.status === "accepted" &&
        (b.requesterId === currentUser.id || b.receiverId === currentUser.id)
      ) {
        connectedUserIds.add(
          b.requesterId === currentUser.id ? b.receiverId : b.requesterId
        );
      }
    }

    const unbondedUsers = allUsers
      .filter((u) => !connectedUserIds.has(u.id))
      .map((u) => ({
        ...u,
        isExclusiveLocked: exclusiveLockedUserIds.has(u.id),
      }));

    const relationByUserId = new Map<
      string,
      {
        type: "active" | "incoming" | "outgoing";
        bondId: number;
        exclusive: boolean;
      }
    >();
    for (const b of allBonds) {
      if (b.requesterId !== currentUser.id && b.receiverId !== currentUser.id)
        continue;
      const otherId =
        b.requesterId === currentUser.id ? b.receiverId : b.requesterId;
      if (b.status === "accepted") {
        relationByUserId.set(otherId, {
          type: "active",
          bondId: b.id,
          exclusive: b.exclusive,
        });
      } else if (b.status === "pending") {
        relationByUserId.set(otherId, {
          type: b.requesterId === currentUser.id ? "outgoing" : "incoming",
          bondId: b.id,
          exclusive: b.exclusive,
        });
      }
    }

    const people = allUsers.map((u) => ({
      ...u,
      isExclusiveLocked: exclusiveLockedUserIds.has(u.id),
      relationship: relationByUserId.get(u.id) ?? null,
    }));

    return {
      user: {
        id: currentUser.id,
        name: currentUser.name,
        username: currentUser.username ?? null,
        email: currentUser.email,
        isExclusiveLocked: exclusiveLockedUserIds.has(currentUser.id),
      },
      currentUserMood: me?.mood ?? "happy",
      activeBond,
      activeBonds,
      outgoingRequest,
      outgoingRequests,
      incomingRequests,
      unbondedUsers,
      people,
    };
  }
);

export const sendBondRequest = createServerFn({ method: "POST" })
  .validator(
    z.object({
      receiverId: z.string().min(1),
      exclusive: z.boolean().optional().default(false),
    })
  )
  .handler(async ({ data }) => {
    const currentUser = await requireSession();
    if (data.receiverId === currentUser.id) {
      throw new Error("You cannot bond with yourself");
    }

    const [senderLocked] = await db
      .select({ id: bond.id })
      .from(bond)
      .where(
        and(
          eq(bond.status, "accepted"),
          eq(bond.receiverId, currentUser.id),
          eq(bond.exclusive, true)
        )
      );
    if (senderLocked) {
      throw new Error(
        "You are in an Exclusive Bond and cannot send new requests"
      );
    }

    const [receiverLocked] = await db
      .select({ id: bond.id })
      .from(bond)
      .where(
        and(
          eq(bond.status, "accepted"),
          eq(bond.receiverId, data.receiverId),
          eq(bond.exclusive, true)
        )
      );
    if (receiverLocked) {
      throw new Error(
        "This user is in an Exclusive Bond and cannot receive requests"
      );
    }

    const existingBetween = await db
      .select({ id: bond.id })
      .from(bond)
      .where(
        or(
          and(
            eq(bond.requesterId, currentUser.id),
            eq(bond.receiverId, data.receiverId)
          ),
          and(
            eq(bond.requesterId, data.receiverId),
            eq(bond.receiverId, currentUser.id)
          )
        )
      );

    if (existingBetween.length > 0) {
      throw new Error("A bond or request already exists with this user");
    }

    await db.insert(bond).values({
      requesterId: currentUser.id,
      receiverId: data.receiverId,
      status: "pending",
      exclusive: data.exclusive,
    });

    await db.insert(notification).values({
      userId: data.receiverId,
      type: "bond_request_incoming",
      message: data.exclusive
        ? `${currentUser.name} (@${currentUser.username ?? "user"}) sent you an Exclusive Bond request`
        : `${currentUser.name} (@${currentUser.username ?? "user"}) sent you a bond request`,
    });

    return { ok: true };
  });

export const respondToBondRequest = createServerFn({ method: "POST" })
  .validator(
    z.object({
      bondId: z.number().int().positive(),
      action: z.enum(["accept", "reject"]),
    })
  )
  .handler(async ({ data }) => {
    const currentUser = await requireSession();

    const [target] = await db
      .select()
      .from(bond)
      .where(
        and(
          eq(bond.id, data.bondId),
          eq(bond.receiverId, currentUser.id),
          eq(bond.status, "pending")
        )
      );

    if (!target) {
      throw new Error("Bond request not found");
    }

    if (data.action === "reject") {
      await db.delete(bond).where(eq(bond.id, target.id));
      await db.insert(notification).values({
        userId: target.requesterId,
        type: "bond_rejected",
        message: `${currentUser.name} (@${currentUser.username ?? "user"}) declined your bond request`,
      });
      return { ok: true };
    }

    const [receiverLocked] = await db
      .select({ id: bond.id })
      .from(bond)
      .where(
        and(
          eq(bond.status, "accepted"),
          eq(bond.receiverId, currentUser.id),
          eq(bond.exclusive, true)
        )
      );
    if (receiverLocked) {
      throw new Error(
        "You are already in an Exclusive Bond and cannot accept new bonds"
      );
    }

    await db
      .update(bond)
      .set({ status: "accepted", updatedAt: new Date() })
      .where(eq(bond.id, target.id));

    await db.insert(notification).values({
      userId: target.requesterId,
      type: "bond_accepted",
      message: target.exclusive
        ? `${currentUser.name} (@${currentUser.username ?? "user"}) accepted your Exclusive Bond request`
        : `${currentUser.name} (@${currentUser.username ?? "user"}) accepted your bond request`,
    });

    // If this bond is Exclusive, cancel other pending requests involving the locked receiver
    if (target.exclusive) {
      await db
        .delete(bond)
        .where(
          and(
            eq(bond.status, "pending"),
            or(
              eq(bond.requesterId, currentUser.id),
              eq(bond.receiverId, currentUser.id)
            )
          )
        );
    }

    return { ok: true };
  });

export const cancelBondRequest = createServerFn({ method: "POST" })
  .validator(z.object({ bondId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession();

    await db
      .delete(bond)
      .where(
        and(
          eq(bond.id, data.bondId),
          eq(bond.requesterId, currentUser.id),
          eq(bond.status, "pending")
        )
      );

    return { ok: true };
  });

export const breakBond = createServerFn({ method: "POST" })
  .validator(z.object({ bondId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession();

    const [deleted] = await db
      .delete(bond)
      .where(
        and(
          eq(bond.id, data.bondId),
          eq(bond.status, "accepted"),
          or(
            eq(bond.requesterId, currentUser.id),
            eq(bond.receiverId, currentUser.id)
          )
        )
      )
      .returning();

    if (deleted) {
      const partnerId =
        deleted.requesterId === currentUser.id
          ? deleted.receiverId
          : deleted.requesterId;
      await db.insert(notification).values({
        userId: partnerId,
        type: "bond_broken",
        message: `${currentUser.name} (@${currentUser.username ?? "user"}) ended the bond`,
      });
    }

    return { ok: true };
  });

export { submitFeedback } from "#/functions/feedback.functions";
export { getPartnerMoodHistory, updateMood } from "#/functions/mood.functions";
export { markNotificationsRead } from "#/functions/notification.functions";
export {
  deletePushSubscription,
  getCheckInReminders,
  getVapidPublicKey,
  saveCheckInReminders,
  savePushSubscription,
} from "#/functions/push.functions";
