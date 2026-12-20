import { useLiveQuery } from '@neon/realtime-react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useCallback, useState } from 'react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '#/components/ui/empty'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from '#/components/ui/item'
import { Spinner } from '#/components/ui/spinner'
import { markNotificationsRead } from '#/lib/bond.functions'
import {
  sealedNotificationsQueryOptions,
  spaceBondQueryOptions,
} from '#/lib/queries'
import { getSealedNotificationsQuery } from '#/lib/realtime.functions'

export const Route = createFileRoute('/notifications')({
  loader: async ({ context }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(spaceBondQueryOptions),
        context.queryClient.ensureQueryData(sealedNotificationsQueryOptions),
      ])
    } catch {
      throw redirect({ to: '/login' })
    }
  },
  pendingComponent: () => (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Spinner />
    </main>
  ),
  component: NotificationsPage,
})

function NotificationsPage() {
  const { data: sealedNotifications } = useSuspenseQuery(
    sealedNotificationsQueryOptions,
  )
  const [isMarking, setIsMarking] = useState(false)

  const refreshQuery = useCallback(() => getSealedNotificationsQuery(), [])
  const { data } = useLiveQuery(sealedNotifications, { refreshQuery })

  const items = data ?? []
  const unreadCount = items.filter((n) => !n.read).length

  const handleMarkAllRead = async () => {
    setIsMarking(true)
    try {
      await markNotificationsRead()
    } finally {
      setIsMarking(false)
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-lg px-6 pt-20 pb-24 md:pb-8">
      <header className="mb-6 flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Bond requests and mood updates in realtime
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            disabled={isMarking}
            onClick={handleMarkAllRead}
          >
            Mark all read
          </Button>
        )}
      </header>

      {items.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No notifications</EmptyTitle>
            <EmptyDescription>You&apos;re all caught up.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup>
          {items.map((n) => (
            <Item key={n.id} variant="outline">
              <ItemContent>
                <ItemTitle>{n.message}</ItemTitle>
                <ItemDescription>
                  {new Date(n.created_at).toLocaleString()}
                </ItemDescription>
              </ItemContent>
              {!n.read && (
                <ItemActions>
                  <Badge variant="secondary">New</Badge>
                </ItemActions>
              )}
            </Item>
          ))}
        </ItemGroup>
      )}

      <div className="mt-6">
        <Button variant="outline" size="sm" asChild>
          <Link to="/space">Back to Space</Link>
        </Button>
      </div>
    </main>
  )
}
