import { createRealtimeClient } from "@neon/realtime/client";
import { drizzleParsers } from "@neon/realtime-drizzle/client";
import { RealtimeProvider } from "@neon/realtime-react";
import { useEffect, useState } from "react";
import {
  HeadContent,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { TanStackDevtools } from "@tanstack/react-devtools";

import { ThemeProvider } from "#/components/theme-provider";
import {
  MobileBottomNav,
  UniversalHeader,
} from "#/components/universal-header";
import { getSessionUser } from "#/functions/auth.functions";
import TanStackQueryDevtools from "../integrations/tanstack-query/devtools";

import appCss from "../styles.css?url";

import type { QueryClient } from "@tanstack/react-query";
import { Agentation } from "agentation";

interface MyRouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      {
        title: "Knowmood",
      },
      {
        name: "theme-color",
        content: "#09090b",
      },
    ],
    links: [
      {
        rel: "icon",
        type: "image/svg+xml",
        href: "/logo.svg",
      },
      {
        rel: "apple-touch-icon",
        href: "/logo.svg",
      },
      {
        rel: "manifest",
        href: "/manifest.webmanifest",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  loader: async () => {
    const user = await getSessionUser();
    return { user };
  },
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  const { user } = Route.useLoaderData();
  const [realtimeClient, setRealtimeClient] = useState<ReturnType<
    typeof createRealtimeClient
  > | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    const rawUrl = import.meta.env.NEON_REALTIME_URL?.trim();
    if (!rawUrl) return;
    const url = rawUrl
      .replace(/^https:\/\//i, "wss://")
      .replace(/^http:\/\//i, "ws://");
    if (!/^wss?:\/\//i.test(url)) return;
    try {
      setRealtimeClient(
        createRealtimeClient({
          url,
          parsers: { ...drizzleParsers },
        })
      );
    } catch (err) {
      console.error("Failed to initialize realtime client:", err);
    }
  }, []);

  const content = (
    <>
      <UniversalHeader user={user} />
      {children}
      <MobileBottomNav user={user} />
    </>
  );

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <ThemeProvider defaultTheme="system" storageKey="theme">
          {realtimeClient ? (
            <RealtimeProvider client={realtimeClient}>
              {content}
            </RealtimeProvider>
          ) : (
            content
          )}
        </ThemeProvider>
        <TanStackDevtools
          config={{
            position: "bottom-right",
          }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
            TanStackQueryDevtools,
          ]}
        />
        {process.env.NODE_ENV === "development" && <Agentation />}
        <Scripts />
      </body>
    </html>
  );
}
