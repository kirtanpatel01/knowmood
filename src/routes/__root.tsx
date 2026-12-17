import { createRealtimeClient } from '@neon/realtime/client'
import { drizzleParsers } from '@neon/realtime-drizzle/client'
import { RealtimeProvider } from '@neon/realtime-react'
import { useEffect, useState } from 'react'
import {
  HeadContent,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { Logo } from '#/components/logo'
import { ModeToggle } from '#/components/mode-toggle'
import { ThemeProvider } from '#/components/theme-provider'
import TanStackQueryDevtools from '../integrations/tanstack-query/devtools'

import appCss from '../styles.css?url'

import type { QueryClient } from '@tanstack/react-query'

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'KnowMood',
      },
    ],
    links: [
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: '/favicon.svg',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  const [realtimeClient, setRealtimeClient] = useState<ReturnType<
    typeof createRealtimeClient
  > | null>(null)

  useEffect(() => {
    const url = import.meta.env.NEON_REALTIME_URL
    if (!url) return
    setRealtimeClient(
      createRealtimeClient({
        url,
        parsers: { ...drizzleParsers },
      }),
    )
  }, [])

  const content = (
    <>
      <div className="fixed top-4 left-4 z-50 flex items-center gap-2">
        <Logo />
        <ModeToggle />
      </div>
      {children}
    </>
  )

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <ThemeProvider defaultTheme="system" storageKey="theme">
          {realtimeClient ? (
            <RealtimeProvider client={realtimeClient}>{content}</RealtimeProvider>
          ) : (
            content
          )}
        </ThemeProvider>
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
            TanStackQueryDevtools,
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
