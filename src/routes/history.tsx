import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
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
  const router = useRouter()
  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      await router.invalidate()
    } finally {
      setIsRefreshing(false)
    }
  }

  if (!partner) {
    return (
      <PageContainer className="flex min-h-dvh items-center justify-center px-4">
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
      </PageContainer>
    )
  }

  return (
    <PageContainer className="flex h-dvh flex-col overflow-hidden">
      <header className="mb-4 flex shrink-0 items-start justify-between gap-3 px-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {partner.name}&apos;s Mood History
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            @{partner.username ?? '—'} · Last 24 hours
          </p>
        </div>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label="Refresh mood history"
          disabled={isRefreshing}
          onClick={handleRefresh}
        >
          {isRefreshing ? (
            <Spinner className="size-4" />
          ) : (
            <RefreshCw className="size-4" />
          )}
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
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
          <ul className="divide-y divide-border">
            {history.map((entry) => {
              const label =
                entry.mood.charAt(0).toUpperCase() + entry.mood.slice(1)
              const moodColor =
                entry.mood === 'happy'
                  ? 'text-emerald-500'
                  : entry.mood === 'sad'
                    ? 'text-sky-500'
                    : entry.mood === 'angry'
                      ? 'text-rose-500'
                      : 'text-amber-500'
              return (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-muted [&_svg]:size-4 ${moodColor}`}
                    >
                      <MoodIcon mood={entry.mood} />
                    </span>
                    <div>
                      <p className="text-sm font-medium leading-none">{label}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatClockTime(entry.createdAt)}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatRelativeTime(entry.createdAt)}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </PageContainer>
  )
}
