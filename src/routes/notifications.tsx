import { useLiveQuery } from "@neon/realtime-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { Trash2 } from "lucide-react";
import { PageContainer } from "#/components/page-container";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "#/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "#/components/ui/item";
import { Spinner } from "#/components/ui/spinner";
import {
  clearAllNotifications,
  deleteNotification,
  markNotificationsRead,
} from "#/functions/notification.functions";
import {
  sealedNotificationsQueryOptions,
  spaceBondQueryOptions,
} from "#/lib/queries";
import { getSealedNotificationsQuery } from "#/functions/realtime.functions";

export const Route = createFileRoute("/notifications")({
  loader: async ({ context }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(spaceBondQueryOptions),
        context.queryClient.ensureQueryData(sealedNotificationsQueryOptions),
      ]);
    } catch {
      throw redirect({ to: "/login" });
    }
  },
  pendingComponent: () => (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Spinner />
    </main>
  ),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { data: sealedNotifications } = useSuspenseQuery(
    sealedNotificationsQueryOptions
  );
  const [isMarking, setIsMarking] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const refreshQuery = useCallback(() => getSealedNotificationsQuery(), []);
  const { data } = useLiveQuery(sealedNotifications, { refreshQuery });

  const items = data ?? [];
  const unreadCount = items.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
    setIsMarking(true);
    try {
      await markNotificationsRead();
    } finally {
      setIsMarking(false);
    }
  };

  const handleClearAll = async () => {
    setIsClearing(true);
    try {
      await clearAllNotifications();
    } finally {
      setIsClearing(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await deleteNotification({ data: { id } });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <PageContainer className="max-w-lg px-4">
      <header className="mb-6 flex items-center justify-between gap-2">
        <div className="flex shrink-0 items-center gap-2">
          {unreadCount > 0 && (
            <Button
              size="sm"
              variant="outline"
              disabled={isMarking}
              onClick={handleMarkAllRead}
            >
              {isMarking && <Spinner className="size-3.5" />}
              Mark all read
            </Button>
          )}
          {items.length > 0 && (
            <Button
              size="sm"
              variant="destructive"
              disabled={isClearing}
              onClick={handleClearAll}
            >
              {isClearing && <Spinner className="size-3.5" />}
              Clear all
            </Button>
          )}
        </div>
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
              <ItemActions>
                {!n.read && <Badge variant="secondary">New</Badge>}
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Clear notification"
                  disabled={deletingId === n.id}
                  onClick={() => handleDelete(n.id)}
                >
                  {deletingId === n.id ? (
                    <Spinner className="size-3.5" />
                  ) : (
                    <Trash2 className="size-4 text-muted-foreground" />
                  )}
                </Button>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}

      <div className="mt-6">
        <Button variant="outline" size="sm" asChild>
          <Link to="/space">Back to Space</Link>
        </Button>
      </div>
    </PageContainer>
  );
}
