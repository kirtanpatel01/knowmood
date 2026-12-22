import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { PageContainer } from '#/components/page-container'
import { MoodIcon } from '#/components/space/mood'
import { Button } from '#/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '#/components/ui/empty'
import { Spinner } from '#/components/ui/spinner'
import { getSessionUser } from '#/functions/auth.functions'
import { getPartnerMoodHistory } from '#/functions/bond.functions'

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

  if (!partner) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6 pt-20 pb-24 md:pb-6">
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
      </main>
    )
  }

  return (
    <PageContainer>
      <header className="mb-8">
        <h1 className="text-xl font-semibold tracking-tight">
          {partner.name}&apos;s Mood History
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          @{partner.username ?? '—'} · Last 24 hours
        </p>
      </header>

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
        <ol className="relative space-y-6 border-l border-rose-500/30 pl-6">
          {history.map((entry, idx) => {
            const label =
              entry.mood.charAt(0).toUpperCase() + entry.mood.slice(1)
            return (
              <li key={entry.id} className="relative">
                <span
                  className={`absolute -left-[37px] flex size-6 items-center justify-center rounded-full border border-rose-500/30 bg-background text-rose-500 [&_svg]:size-3.5 ${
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
    </PageContainer>
  )
}
