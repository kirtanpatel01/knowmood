import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { HeartHandshake, Users } from 'lucide-react'
import { useState } from 'react'
import { AvailableUsersCard } from '#/components/space/available-users-card'
import { BondCard } from '#/components/space/bond-card'
import { NotificationPopover } from '#/components/space/notification-popover'
import { ProfilePopover } from '#/components/space/profile-popover'
import { Spinner } from '#/components/ui/spinner'
import { LiveBondsWatcher } from '#/hooks/use-live-bonds'
import { getSessionUser } from '#/lib/auth.functions'
import {
  sealedBondsQueryOptions,
  sealedNotificationsQueryOptions,
  spaceBondQueryOptions,
} from '#/lib/queries'

export const Route = createFileRoute('/bond')({
  beforeLoad: async () => {
    const user = await getSessionUser()
    if (!user) {
      throw redirect({ to: '/login' })
    }
  },
  loader: async ({ context }) => {
    const [data] = await Promise.all([
      context.queryClient.ensureQueryData(spaceBondQueryOptions),
      context.queryClient.ensureQueryData(sealedNotificationsQueryOptions),
      context.queryClient.ensureQueryData(sealedBondsQueryOptions),
    ])
    return data
  },
  pendingComponent: () => (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Spinner />
    </main>
  ),
  component: BondPage,
})

function BondPage() {
  const { data: bondData } = useSuspenseQuery(spaceBondQueryOptions)
  const { user } = bondData
  const [mobileTab, setMobileTab] = useState<'bond' | 'users'>('bond')

  const canSendRequest = !bondData.activeBond && !bondData.outgoingRequest

  const bondCard = (
    <BondCard
      activeBond={bondData.activeBond}
      outgoingRequest={bondData.outgoingRequest}
      incomingRequests={bondData.incomingRequests}
    />
  )

  const availableUsersCard = (
    <AvailableUsersCard
      users={bondData.unbondedUsers}
      canSendRequest={canSendRequest}
      pendingReceiverId={bondData.outgoingRequest?.receiver?.id ?? null}
      incomingRequesterIds={bondData.incomingRequests.map((r) => r.requester.id)}
    />
  )

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <LiveBondsWatcher />
      <NotificationPopover />
      <ProfilePopover user={user} />

      <div className="w-full max-w-md pb-20 md:hidden">
        {mobileTab === 'bond' ? bondCard : availableUsersCard}

        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 border-t bg-background/95 backdrop-blur">
          <button
            type="button"
            onClick={() => setMobileTab('bond')}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-xs transition-colors ${
              mobileTab === 'bond'
                ? 'font-semibold text-foreground'
                : 'text-muted-foreground'
            }`}
          >
            <HeartHandshake className="size-5" />
            <span>Bond</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('users')}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-xs transition-colors ${
              mobileTab === 'users'
                ? 'font-semibold text-foreground'
                : 'text-muted-foreground'
            }`}
          >
            <Users className="size-5" />
            <span>Available Users</span>
          </button>
        </nav>
      </div>

      <div className="hidden w-full max-w-4xl gap-6 md:grid md:grid-cols-2">
        {bondCard}
        {availableUsersCard}
      </div>
    </main>
  )
}
