import { useLiveQuery } from '@neon/realtime-react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Bell } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover'
import { ScrollArea } from '#/components/ui/scroll-area'
import { Separator } from '#/components/ui/separator'
import { markNotificationsRead } from '#/functions/bond.functions'
import { sealedNotificationsQueryOptions } from '#/lib/queries'
import { getSealedNotificationsQuery } from '#/functions/realtime.functions'

function formatRelativeTime(dateInput: string | Date) {
  const diffMs = Date.now() - new Date(dateInput).getTime()
  const mins = Math.max(1, Math.floor(diffMs / 60_000))
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function renderMessageWithUsername(message: string) {
  const parts = message.split(/(@[a-zA-Z0-9_.]+)/g)
  return parts.map((part, i) =>
    part.startsWith('@') ? (
      <span key={i} className="font-semibold text-foreground">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

export function NotificationPopover() {
  const { data: sealedQuery } = useSuspenseQuery(sealedNotificationsQueryOptions)
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [isMarking, setIsMarking] = useState(false)

  const refreshQuery = useCallback(() => getSealedNotificationsQuery(), [])
  const { data } = useLiveQuery(sealedQuery, { refreshQuery })
  const lastDataRef = useRef(data)
  if (data !== undefined) {
    lastDataRef.current = data
  }

  const allItems = data ?? lastDataRef.current ?? []
  const unreadCount = allItems.filter((n) => !n.read).length
  const items = filter === 'unread' ? allItems.filter((n) => !n.read) : allItems

  const handleMarkAllRead = async () => {
    setIsMarking(true)
    try {
      await markNotificationsRead()
    } finally {
      setIsMarking(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
        <div className="relative">
          <PopoverTrigger asChild>
            <Button variant="outline" size="icon-sm" aria-label="Notifications">
              <Bell />
            </Button>
          </PopoverTrigger>
          {unreadCount > 0 && (
            <span className="pointer-events-none absolute -top-1.5 -right-1.5">
              <Badge className='w-4 h-4 p-0'>{unreadCount}</Badge>
            </span>
          )}
        </div>

        <PopoverContent align="end" className="w-[380px] gap-0 rounded-2xl p-0">
          <div className="flex items-center justify-between px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant={filter === 'all' ? 'secondary' : 'ghost'}
                onClick={() => setFilter('all')}
              >
                All
              </Button>
              <Button
                size="sm"
                variant={filter === 'unread' ? 'secondary' : 'ghost'}
                onClick={() => setFilter('unread')}
              >
                Unread
              </Button>
            </div>
          </div>

          <Separator />

          <div className="h-80 overflow-hidden">
            <ScrollArea className="h-full">
              {items.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  {filter === 'unread'
                    ? 'No unread notifications.'
                    : 'No notifications yet.'}
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {items.slice(0, 20).map((n) => {
                    const content = (
                      <>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-sm leading-snug">
                            {renderMessageWithUsername(n.message)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatRelativeTime(n.created_at)}
                          </p>
                        </div>
                        {!n.read && (
                          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-emerald-500" />
                        )}
                      </>
                    )

                    if (n.type.startsWith('bond_')) {
                      return (
                        <Link
                          key={n.id}
                          to="/bond"
                          onClick={() => setOpen(false)}
                          className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/60"
                        >
                          {content}
                        </Link>
                      )
                    }

                    return (
                      <div
                        key={n.id}
                        className="flex items-start gap-3 px-4 py-3"
                      >
                        {content}
                      </div>
                    )
                  })}
                </div>
              )}
            </ScrollArea>
          </div>

          <Separator />

          <div className="flex items-center justify-between px-4 py-2.5">
            {unreadCount > 0 ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={isMarking}
                onClick={handleMarkAllRead}
              >
                Mark all read
              </Button>
            ) : (
              <span />
            )}
            <Button variant="outline" size="sm" asChild>
              <Link to="/notifications">View all</Link>
            </Button>
          </div>
        </PopoverContent>
    </Popover>
  )
}
