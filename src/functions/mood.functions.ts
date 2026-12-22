import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { and, desc, eq, gte, lt, or } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '#/db/index'
import { bond, moodHistory, notification, user } from '#/db/schema'
import { auth } from '#/lib/auth'
import { sendPushToUser } from '#/lib/push'

async function requireSession() {
  const headers = getRequestHeaders()
  const session = await auth.api.getSession({ headers })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user
}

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
          or(
            eq(bond.requesterId, currentUser.id),
            eq(bond.receiverId, currentUser.id),
          ),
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
          happy:
            'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f604.png',
          sad: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f622.png',
          angry:
            'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f621.png',
          bored:
            'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/1f971.png',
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
          or(
            eq(bond.requesterId, currentUser.id),
            eq(bond.receiverId, currentUser.id),
          ),
        ),
      )

    if (!activeBond) return { partner: null, history: [] }

    const partnerId =
      activeBond.requesterId === currentUser.id
        ? activeBond.receiverId
        : activeBond.requesterId

    const [partner] = await db
      .select({ id: user.id, name: user.name, username: user.username })
      .from(user)
      .where(eq(user.id, partnerId))

    if (!partner) return { partner: null, history: [] }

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
          gte(moodHistory.createdAt, cutoff),
        ),
      )
      .orderBy(desc(moodHistory.createdAt))

    return { partner, history }
  },
)
