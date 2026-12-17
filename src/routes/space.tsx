import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { BondedCard } from '#/components/space/bonded-card'
import { MoodSelector } from '#/components/space/mood'
import { NotificationPopover } from '#/components/space/notification-popover'
import { ProfilePopover } from '#/components/space/profile-popover'
import { Button } from '#/components/ui/button'
import { Card, CardContent } from '#/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '#/components/ui/empty'
import { Spinner } from '#/components/ui/spinner'
import { LiveBondsWatcher } from '#/hooks/use-live-bonds'
import { getSessionUser } from '#/lib/auth.functions'
import {
  sealedBondsQueryOptions,
  sealedNotificationsQueryOptions,
  sealedPartnerMoodQueryOptions,
  spaceBondQueryOptions,
} from '#/lib/queries'

export const Route = createFileRoute('/space')({
  beforeLoad: async () => {
    const user = await getSessionUser()
    if (!user) {
      throw redirect({ to: '/login' })
    }
  },
  loader: async ({ context }) => {
    const [bondData] = await Promise.all([
      context.queryClient.ensureQueryData(spaceBondQueryOptions),
      context.queryClient.ensureQueryData(sealedNotificationsQueryOptions),
      context.queryClient.ensureQueryData(sealedBondsQueryOptions),
    ])
    if (bondData.activeBond?.partner) {
      await context.queryClient.ensureQueryData(
        sealedPartnerMoodQueryOptions(bondData.activeBond.partner.id),
      )
    }
    return bondData
  },
  pendingComponent: () => (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Spinner />
    </main>
  ),
  component: SpacePage,
})

function SpacePage() {
  const { data: bondData } = useSuspenseQuery(spaceBondQueryOptions)
  const { user } = bondData

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <LiveBondsWatcher />
      <NotificationPopover />
      <ProfilePopover user={user} />

      {bondData.activeBond?.partner ? (
        <>
          <BondedCard
            bondId={bondData.activeBond.bondId}
            partner={bondData.activeBond.partner}
          />
          <MoodSelector initialMood={bondData.currentUserMood} />
        </>
      ) : (
        <div className="w-full max-w-md">
          <Card>
            <CardContent>
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No bond yet</EmptyTitle>
                  <EmptyDescription>
                    Add a person as your bond to continue and share your mood.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button asChild>
                    <Link to="/bond">Go to Bond</Link>
                  </Button>
                </EmptyContent>
              </Empty>
            </CardContent>
          </Card>
        </div>
      )}
    </main>
  )
}
