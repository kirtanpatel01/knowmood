import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { desc, eq, or } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '#/db/index'
import { bond, notification, user } from '#/db/schema'
import { auth } from '#/lib/auth'
import { realtime } from '#/lib/realtime'

async function requireUserId() {
  const headers = getRequestHeaders()
  const session = await auth.api.getSession({ headers })
  if (!session?.user) {
    throw new Error('Unauthorized')
  }
  return session.user.id
}

export const getSealedNotificationsQuery = createServerFn({ method: 'GET' }).handler(
  async () => {
    const userId = await requireUserId()
    const query = db
      .select({
        id: notification.id,
        user_id: notification.userId,
        type: notification.type,
        message: notification.message,
        read: notification.read,
        created_at: notification.createdAt,
      })
      .from(notification)
      .where(eq(notification.userId, userId))
      .orderBy(desc(notification.id))
      .limit(50)

    return await realtime.seal({ query })
  },
)

export const getSealedPartnerMoodQuery = createServerFn({ method: 'GET' })
  .validator(z.object({ partnerId: z.string().min(1) }))
  .handler(async ({ data }) => {
    await requireUserId()
    const query = db
      .select({
        id: user.id,
        mood: user.mood,
      })
      .from(user)
      .where(eq(user.id, data.partnerId))

    return await realtime.seal({ query })
  })

export const getSealedBondsQuery = createServerFn({ method: 'GET' }).handler(
  async () => {
    const userId = await requireUserId()
    const query = db
      .select({
        id: bond.id,
        requester_id: bond.requesterId,
        receiver_id: bond.receiverId,
        status: bond.status,
      })
      .from(bond)
      .where(or(eq(bond.requesterId, userId), eq(bond.receiverId, userId)))

    return await realtime.seal({ query })
  },
)
