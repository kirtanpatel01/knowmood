import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { MoodIcon } from '#/components/space/mood'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '#/components/ui/empty'
import { Spinner } from '#/components/ui/spinner'
import { getSessionUser } from '#/lib/auth.functions'
import { getPartnerMoodHistory } from '#/lib/bond.functions'

export const Route = createFileRoute('/history')({
  beforeLoad: async () => {
    const user = await getSessionUser()
    if (!user) {
      throw redirect({ to: '/login' })
    }
  },
  loader: async () => {
    return await getPartnerMoodHistory()
  },
  pendingComponent: () => (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Spinner />
    </main>
  ),
  component: HistoryPage,
})

function formatRelativeTime(dateInput: string | Date) {
  const diffMs = Date.now() - new Date(dateInput).getTime()
  const mins = Math.max(1, Math.floor(diffMs / 60_000))
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  return `${hours}h ago`
}

function formatClockTime(dateInput: string | Date) {
  return new Date(dateInput).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function HistoryPage() {
  const { partner, history } = Route.useLoaderData()

  return (
    <main className="flex min-h-dvh items-center justify-center p-6 pt-20 pb-24 md:pt-20 md:pb-6">
      <div className="w-full max-w-md">
        {!partner ? (
          <Card>
            <CardContent>
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No bond yet</EmptyTitle>
                  <EmptyDescription>
                    Add a person as your bond to see their 24-hour mood history.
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
        ) : (
          <Card className="border-rose-500/25 bg-rose-500/5 shadow-lg shadow-rose-500/15 dark:bg-rose-950/20 dark:shadow-rose-500/10">
            <CardHeader>
              <CardTitle>{partner.name}&apos;s Mood History</CardTitle>
              <CardDescription>
                @{partner.username ?? '—'} · Last 24 hours
              </CardDescription>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyTitle>No mood changes yet</EmptyTitle>
                    <EmptyDescription>
                      Mood updates from the last 24 hours will appear here.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <ol className="relative space-y-5 border-l border-rose-500/30 pl-6">
                  {history.map((entry, idx) => {
                    const label =
                      entry.mood.charAt(0).toUpperCase() + entry.mood.slice(1)
                    return (
                      <li key={entry.id} className="relative">
                        <span
                          className={`absolute -left-[33px] flex size-6 items-center justify-center rounded-full border border-rose-500/30 bg-background text-rose-500 [&_svg]:size-3.5 ${
                            idx === 0 ? 'ring-2 ring-rose-500/30' : ''
                          }`}
                        >
                          <MoodIcon mood={entry.mood} />
                        </span>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="font-medium leading-none">{label}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {formatClockTime(entry.createdAt)}
                            </p>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {formatRelativeTime(entry.createdAt)}
                          </span>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  )
}
