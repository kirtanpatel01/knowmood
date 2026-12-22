import {
  IconClock,
  IconClockFilled,
  IconHome,
  IconHomeFilled,
  IconSettings,
  IconSettingsFilled,
  IconUser,
  IconUserFilled,
} from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { Bell, History, Home, Settings } from 'lucide-react'
import { Suspense } from 'react'
import { Logo } from '#/components/logo'
import { ModeToggle } from '#/components/mode-toggle'
import { PwaInstallButton } from '#/components/pwa-install-button'
import { NotificationPopover } from '#/components/space/notification-popover'
import { Button } from '#/components/ui/button'

type HeaderUser = {
  name: string
  username?: string | null
  email: string
}

function NotificationFallback() {
  return (
    <Button variant="outline" size="icon" aria-label="Notifications" disabled>
      <Bell />
    </Button>
  )
}

export function UniversalHeader({ user }: { user: HeaderUser | null }) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-4 py-2 bg-background border-b border-border/60">
      <div className="flex items-center gap-2">
        <Logo />
        <div className="hidden md:block">
          <ModeToggle />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <PwaInstallButton />

        {user && (
          <Suspense fallback={<NotificationFallback />}>
            <NotificationPopover />
          </Suspense>
        )}

        <div className="md:hidden">
          <ModeToggle />
        </div>

        {user && (
          <div className="hidden items-center gap-2 md:flex">
            <Button variant="outline" size="icon" asChild>
              <Link to="/history" aria-label="History">
                <History />
              </Link>
            </Button>
            <Button variant="outline" size="icon" asChild>
              <Link to="/settings" aria-label="Settings">
                <Settings />
              </Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  )
}

const MOBILE_NAV_ITEMS = [
  { to: '/space', label: 'Space', Icon: IconHome, ActiveIcon: IconHomeFilled },
  {
    to: '/bond',
    label: 'Bond',
    Icon: IconUser,
    ActiveIcon: IconUserFilled,
  },
  {
    to: '/history',
    label: 'History',
    Icon: IconClock,
    ActiveIcon: IconClockFilled,
  },
  {
    to: '/settings',
    label: 'Settings',
    Icon: IconSettings,
    ActiveIcon: IconSettingsFilled,
  },
] as const

export function MobileBottomNav({ user }: { user: HeaderUser | null }) {
  if (!user) return null

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed right-0 bottom-0 left-0 z-50 grid w-full grid-cols-4 border-t border-muted/60 bg-background pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {MOBILE_NAV_ITEMS.map(({ to, label, Icon, ActiveIcon }) => (
        <Button
          key={to}
          variant="ghost"
          size="icon"
          asChild
          className="h-10 border-none w-full rounded-none text-muted-foreground"
        >
          <Link
            to={to}
            aria-label={label}
            activeProps={{ className: 'text-foreground bg-muted/60' }}
          >
            {({ isActive }) =>
              isActive ? (
                <ActiveIcon className="size-5 fill-foreground" />
              ) : (
                <Icon className="size-5" />
              )
            }
          </Link>
        </Button>
      ))}
    </nav>
  )
}
