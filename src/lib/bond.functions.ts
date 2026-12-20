import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { and, desc, eq, gte, lt, ne, or } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '#/db/index'
import { bond, feedback, moodHistory, notification, pushSubscription, user } from '#/db/schema'
import { auth } from '#/lib/auth'
import { sendPushToUser } from '#/lib/push'

async function requireSession() {
  const headers = getRequestHeaders()
  const session = await auth.api.getSession({ headers })
  if (!session?.user) {
    throw new Error('Unauthorized')
  }
  return session.user
}

export const getSpaceBondData = createServerFn({ method: 'GET' }).handler(async () => {
  const currentUser = await requireSession()

  const allBonds = await db.select().from(bond)
  const allUsers = await db
    .select({
      id: user.id,
      name: user.name,
      username: user.username,
      mood: user.mood,
    })
    .from(user)
    .where(ne(user.id, currentUser.id))

  const [me] = await db
    .select({ mood: user.mood })
    .from(user)
    .where(eq(user.id, currentUser.id))

  const userMap = new Map(allUsers.map((u) => [u.id, u]))

  const acceptedBond = allBonds.find(
    (b) =>
      b.status === 'accepted' &&
      (b.requesterId === currentUser.id || b.receiverId === currentUser.id),
  )

  const activeBond = acceptedBond
    ? {
        bondId: acceptedBond.id,
        partner:
          userMap.get(
            acceptedBond.requesterId === currentUser.id
              ? acceptedBond.receiverId
              : acceptedBond.requesterId,
          ) ?? null,
      }
    : null

  const pendingOutgoing = allBonds.find(
    (b) => b.status === 'pending' && b.requesterId === currentUser.id,
  )

  const outgoingRequest = pendingOutgoing
    ? {
        bondId: pendingOutgoing.id,
        receiver: userMap.get(pendingOutgoing.receiverId) ?? null,
      }
    : null

  const incomingRequests = allBonds
    .filter((b) => b.status === 'pending' && b.receiverId === currentUser.id)
    .map((b) => ({
      bondId: b.id,
      requester: userMap.get(b.requesterId) ?? null,
    }))
    .filter((r): r is { bondId: number; requester: NonNullable<typeof r.requester> } =>
      Boolean(r.requester),
    )

  const bondedUserIds = new Set<string>()
  for (const b of allBonds) {
    if (b.status === 'accepted') {
      bondedUserIds.add(b.requesterId)
      bondedUserIds.add(b.receiverId)
    }
  }

  const unbondedUsers = allUsers.filter((u) => !bondedUserIds.has(u.id))

  return {
    user: {
      id: currentUser.id,
      name: currentUser.name,
      username: currentUser.username ?? null,
      email: currentUser.email,
    },
    currentUserMood: me?.mood ?? 'happy',
    activeBond,
    outgoingRequest,
    incomingRequests,
    unbondedUsers,
  }
})

export const sendBondRequest = createServerFn({ method: 'POST' })
  .validator(z.object({ receiverId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession()
    if (data.receiverId === currentUser.id) {
      throw new Error('You cannot bond with yourself')
    }

    const existing = await db
      .select()
      .from(bond)
      .where(
        or(
          and(
            eq(bond.status, 'accepted'),
            or(
              eq(bond.requesterId, currentUser.id),
              eq(bond.receiverId, currentUser.id),
              eq(bond.requesterId, data.receiverId),
              eq(bond.receiverId, data.receiverId),
            ),
          ),
          and(eq(bond.status, 'pending'), eq(bond.requesterId, currentUser.id)),
          and(
            eq(bond.status, 'pending'),
            eq(bond.requesterId, data.receiverId),
            eq(bond.receiverId, currentUser.id),
          ),
        ),
      )

    if (existing.length > 0) {
      throw new Error('Cannot send bond request: an active or pending bond already exists')
    }

    await db.insert(bond).values({
      requesterId: currentUser.id,
      receiverId: data.receiverId,
      status: 'pending',
    })

    await db.insert(notification).values({
      userId: data.receiverId,
      type: 'bond_request_incoming',
      message: `${currentUser.name} (@${currentUser.username ?? 'user'}) sent you a bond request`,
    })

    return { ok: true }
  })

export const respondToBondRequest = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      bondId: z.number().int().positive(),
      action: z.enum(['accept', 'reject']),
    }),
  )
  .handler(async ({ data }) => {
    const currentUser = await requireSession()

    const [target] = await db
      .select()
      .from(bond)
      .where(
        and(
          eq(bond.id, data.bondId),
          eq(bond.receiverId, currentUser.id),
          eq(bond.status, 'pending'),
        ),
      )

    if (!target) {
      throw new Error('Bond request not found')
    }

    if (data.action === 'reject') {
      await db.delete(bond).where(eq(bond.id, target.id))
      await db.insert(notification).values({
        userId: target.requesterId,
        type: 'bond_rejected',
        message: `${currentUser.name} (@${currentUser.username ?? 'user'}) declined your bond request`,
      })
      return { ok: true }
    }

    await db
      .update(bond)
      .set({ status: 'accepted', updatedAt: new Date() })
      .where(eq(bond.id, target.id))

    await db.insert(notification).values({
      userId: target.requesterId,
      type: 'bond_accepted',
      message: `${currentUser.name} (@${currentUser.username ?? 'user'}) accepted your bond request`,
    })

    // Clean up any other pending requests involving either user
    await db
      .delete(bond)
      .where(
        and(
          eq(bond.status, 'pending'),
          or(
            eq(bond.requesterId, currentUser.id),
            eq(bond.receiverId, currentUser.id),
            eq(bond.requesterId, target.requesterId),
            eq(bond.receiverId, target.requesterId),
          ),
        ),
      )

    return { ok: true }
  })

export const cancelBondRequest = createServerFn({ method: 'POST' })
  .validator(z.object({ bondId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession()

    await db
      .delete(bond)
      .where(
        and(
          eq(bond.id, data.bondId),
          eq(bond.requesterId, currentUser.id),
          eq(bond.status, 'pending'),
        ),
      )

    return { ok: true }
  })

export const breakBond = createServerFn({ method: 'POST' })
  .validator(z.object({ bondId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession()

    const [deleted] = await db
      .delete(bond)
      .where(
        and(
          eq(bond.id, data.bondId),
          eq(bond.status, 'accepted'),
          or(eq(bond.requesterId, currentUser.id), eq(bond.receiverId, currentUser.id)),
        ),
      )
      .returning()

    if (deleted) {
      const partnerId =
        deleted.requesterId === currentUser.id ? deleted.receiverId : deleted.requesterId
      await db.insert(notification).values({
        userId: partnerId,
        type: 'bond_broken',
        message: `${currentUser.name} (@${currentUser.username ?? 'user'}) ended the bond`,
      })
    }

    return { ok: true }
  })

export const updateMood = createServerFn({ method: 'POST' })
  .validator(z.object({ mood: z.enum(['happy', 'sad', 'angry', 'bored']) }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession()

    await db
      .update(user)
      .set({ mood: data.mood, updatedAt: new Date() })
      .where(eq(user.id, currentUser.id))

    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000)
    await db.delete(moodHistory).where(lt(moodHistory.createdAt, cutoff))
    await db.insert(moodHistory).values({
      userId: currentUser.id,
      mood: data.mood,
    })

    const [activeBond] = await db
      .select()
      .from(bond)
      .where(
        and(
          eq(bond.status, 'accepted'),
          or(eq(bond.requesterId, currentUser.id), eq(bond.receiverId, currentUser.id)),
        ),
      )

    if (activeBond) {
      const partnerId =
        activeBond.requesterId === currentUser.id
          ? activeBond.receiverId
          : activeBond.requesterId
      const formatted = data.mood.charAt(0).toUpperCase() + data.mood.slice(1)
      const message = `${currentUser.name} is now feeling ${formatted}`
      await db.insert(notification).values({
        userId: partnerId,
        type: 'mood_changed',
        message,
      })
      try {
        const moodIcons: Record<string, string> = {
          happy: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f604.png',
          sad: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f622.png',
          angry: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f621.png',
          bored: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f971.png',
        }
        await sendPushToUser(partnerId, {
          title: 'KnowMood',
          body: message,
          url: '/space',
          icon: moodIcons[data.mood] ?? '/logo.svg',
        })
      } catch (err) {
        console.error('Push notification failed:', err)
      }
    }

    return { ok: true }
  })

export const markNotificationsRead = createServerFn({ method: 'POST' }).handler(
  async () => {
    const currentUser = await requireSession()

    await db
      .update(notification)
      .set({ read: true })
      .where(and(eq(notification.userId, currentUser.id), eq(notification.read, false)))

    return { ok: true }
  },
)

export const getPartnerMoodHistory = createServerFn({ method: 'GET' }).handler(
  async () => {
    const currentUser = await requireSession()
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000)

    await db.delete(moodHistory).where(lt(moodHistory.createdAt, cutoff))

    const [activeBond] = await db
      .select()
      .from(bond)
      .where(
        and(
          eq(bond.status, 'accepted'),
          or(eq(bond.requesterId, currentUser.id), eq(bond.receiverId, currentUser.id)),
        ),
      )

    if (!activeBond) {
      return { partner: null, history: [] }
    }

    const partnerId =
      activeBond.requesterId === currentUser.id
        ? activeBond.receiverId
        : activeBond.requesterId

    const [partner] = await db
      .select({
        id: user.id,
        name: user.name,
        username: user.username,
      })
      .from(user)
      .where(eq(user.id, partnerId))

    if (!partner) {
      return { partner: null, history: [] }
    }

    const history = await db
      .select({
        id: moodHistory.id,
        mood: moodHistory.mood,
        createdAt: moodHistory.createdAt,
      })
      .from(moodHistory)
      .where(
        and(eq(moodHistory.userId, partnerId), gte(moodHistory.createdAt, cutoff)),
      )
      .orderBy(desc(moodHistory.createdAt))

    return { partner, history }
  },
)

export const submitFeedback = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      message: z
        .string()
        .trim()
        .min(3, 'Feedback must be at least 3 characters')
        .max(1000, 'Feedback must be at most 1000 characters'),
    }),
  )
  .handler(async ({ data }) => {
    const currentUser = await requireSession()

    await db.insert(feedback).values({
      userId: currentUser.id,
      message: data.message,
    })

    return { ok: true }
  })

export const getVapidPublicKey = createServerFn({ method: 'GET' }).handler(
  async () => {
    return process.env.VAPID_PUBLIC_KEY?.trim() ?? null
  },
)

export const savePushSubscription = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      endpoint: z.string().url(),
      keys: z.object({
        p256dh: z.string().min(1),
        auth: z.string().min(1),
      }),
    }),
  )
  .handler(async ({ data }) => {
    const currentUser = await requireSession()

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
      })

    return { ok: true }
  })

export const deletePushSubscription = createServerFn({ method: 'POST' })
  .validator(z.object({ endpoint: z.string().url() }))
  .handler(async ({ data }) => {
    const currentUser = await requireSession()

    await db
      .delete(pushSubscription)
      .where(
        and(
          eq(pushSubscription.userId, currentUser.id),
          eq(pushSubscription.endpoint, data.endpoint),
        ),
      )

    return { ok: true }
  })
