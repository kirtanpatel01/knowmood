import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Lock, Search, X } from "lucide-react";
import { useState } from "react";
import { PageContainer } from "#/components/page-container";
import { Alert, AlertDescription } from "#/components/ui/alert";
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarImage,
} from "#/components/ui/avatar";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { Switch } from "#/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { LiveBondsWatcher } from "#/hooks/use-live-bonds";
import { getSessionUser } from "#/functions/auth.functions";
import { getAvatarUrlsByUserIds } from "#/functions/avatar.functions";
import {
  breakBond,
  cancelBondRequest,
  respondToBondRequest,
  sendBondRequest,
} from "#/functions/bond.functions";
import {
  sealedBondsQueryOptions,
  sealedNotificationsQueryOptions,
  sessionUserQueryOptions,
  spaceBondQueryOptions,
} from "#/lib/queries";

export const Route = createFileRoute("/bond")({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(
      sessionUserQueryOptions,
    );
    if (!user) throw redirect({ to: "/login" });
  },
  loader: async ({ context }) => {
    const [data] = await Promise.all([
      context.queryClient.ensureQueryData(spaceBondQueryOptions),
      context.queryClient.ensureQueryData(sealedNotificationsQueryOptions),
      context.queryClient.ensureQueryData(sealedBondsQueryOptions),
    ]);
    return data;
  },
  pendingComponent: () => (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Spinner />
    </main>
  ),
  component: BondPage,
});

function BondPage() {
  const { data } = useSuspenseQuery(spaceBondQueryOptions);
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [targetUser, setTargetUser] = useState<
    (typeof data.people)[number] | null
  >(null);
  const [requestExclusive, setRequestExclusive] = useState(false);

  const isLocked = data.user.isExclusiveLocked;
  const query = search.trim().toLowerCase().replace(/^@/, "");
  const people = query
    ? data.people.filter(
        (u) =>
          u.name.toLowerCase().includes(query) ||
          (u.username?.toLowerCase().includes(query) ?? false),
      )
    : data.people;
  const userIds = data.people.map((u) => u.id);

  const { data: avatarData } = useQuery({
    queryKey: ["bond-avatars", userIds],
    queryFn: () => getAvatarUrlsByUserIds({ data: { userIds } }),
    enabled: userIds.length > 0,
    staleTime: 30 * 60 * 1000,
  });
  const avatars = avatarData?.avatars ?? {};

  async function run(id: string | number, fn: () => Promise<unknown>) {
    setError(null);
    setBusyId(id);
    try {
      await fn();
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusyId(null);
    }
  }

  function renderAction(u: (typeof people)[number]) {
    const rel = u.relationship;

    if (rel?.type === "active") {
      const busy = busyId === rel.bondId;
      return (
        <Button
          size="sm"
          variant="destructive"
          disabled={busy}
          onClick={() =>
            run(rel.bondId, () => breakBond({ data: { bondId: rel.bondId } }))
          }
        >
          {busy && <Spinner className="size-3.5" />}
          Break
        </Button>
      );
    }

    if (rel?.type === "incoming") {
      const busy = busyId === rel.bondId;
      return (
        <>
          <Button
            size="sm"
            disabled={busy || isLocked}
            onClick={() =>
              run(rel.bondId, () =>
                respondToBondRequest({
                  data: { bondId: rel.bondId, action: "accept" },
                }),
              )
            }
          >
            {busy && <Spinner className="size-3.5" />}
            Accept
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              run(rel.bondId, () =>
                respondToBondRequest({
                  data: { bondId: rel.bondId, action: "reject" },
                }),
              )
            }
          >
            {busy && <Spinner className="size-3.5" />}
            Decline
          </Button>
        </>
      );
    }

    if (rel?.type === "outgoing") {
      const busy = busyId === rel.bondId;
      return (
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() =>
            run(rel.bondId, () =>
              cancelBondRequest({ data: { bondId: rel.bondId } }),
            )
          }
        >
          {busy && <Spinner className="size-3.5" />}
          Cancel
        </Button>
      );
    }

    if (isLocked || u.isExclusiveLocked) {
      return (
        <Button size="sm" disabled>
          {u.isExclusiveLocked ? "Locked" : "Add"}
        </Button>
      );
    }

    return (
      <Button
        size="sm"
        disabled={busyId === u.id}
        onClick={() => {
          setRequestExclusive(false);
          setTargetUser(u);
        }}
      >
        {busyId === u.id && <Spinner className="size-3.5" />}
        Add
      </Button>
    );
  }

  const incoming = people.filter((u) => u.relationship?.type === "incoming");
  const others = people.filter((u) => u.relationship?.type !== "incoming");

  function renderPersonRow(u: (typeof people)[number]) {
    const locked = u.isExclusiveLocked || Boolean(u.relationship?.exclusive);
    return (
      <div
        key={u.id}
        className="flex items-center justify-between gap-3 px-4 py-3"
      >
        <div className="flex min-w-0 items-center gap-3">
          <Avatar
            className={
              locked
                ? "size-11 shrink-0 ring-2 ring-amber-500 ring-offset-2 ring-offset-background"
                : "size-11 shrink-0"
            }
          >
            {avatars[u.id] && <AvatarImage src={avatars[u.id]} alt={u.name} />}
            <AvatarFallback>{u.name.slice(0, 2).toUpperCase()}</AvatarFallback>
            {locked && (
              <AvatarBadge className="size-4 bg-amber-500 text-white">
                <Lock className="size-2.5" />
              </AvatarBadge>
            )}
          </Avatar>
          <div className="min-w-0 text-sm">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-medium">{u.name}</p>
              {locked && (
                <Badge
                  variant="outline"
                  className="border-amber-500/50 text-[10px] text-amber-600 dark:text-amber-400"
                >
                  Exclusive
                </Badge>
              )}
            </div>
            <p className="truncate text-muted-foreground">
              @{u.username ?? "unknown"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">{renderAction(u)}</div>
      </div>
    );
  }

  return (
    <PageContainer className="flex h-dvh flex-col gap-4 overflow-hidden pb-10 md:pb-4">
      <LiveBondsWatcher />

      <div className="px-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or @username"
            aria-label="Search people"
            autoComplete="off"
            spellCheck={false}
            className="pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLocked && (
        <div className="px-4">
          <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
            <Lock className="size-4" />
            <AlertDescription>
              You are in an Exclusive Bond and cannot send or accept new
              requests.
            </AlertDescription>
          </Alert>
        </div>
      )}

      <Tabs defaultValue="people" className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 px-4">
          <TabsList>
            <TabsTrigger value="people">People</TabsTrigger>
            <TabsTrigger value="requests">
              Requests{incoming.length > 0 ? ` (${incoming.length})` : ""}
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <TabsContent value="people">
            <div className="divide-y divide-border">
              {others.length === 0 ? (
                <div className="space-y-2 py-8 text-center text-sm text-muted-foreground">
                  <p>
                    {search.trim()
                      ? `No matches for "${search.trim()}".`
                      : "No other users available."}
                  </p>
                  {search.trim() && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSearch("")}
                    >
                      Clear search
                    </Button>
                  )}
                </div>
              ) : (
                others.map(renderPersonRow)
              )}
            </div>
          </TabsContent>

          <TabsContent value="requests">
            <div className="divide-y divide-border">
              {incoming.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No pending requests.
                </p>
              ) : (
                incoming.map(renderPersonRow)
              )}
            </div>
          </TabsContent>
        </div>
      </Tabs>

      <Dialog
        open={Boolean(targetUser)}
        onOpenChange={(open) => {
          if (!open) setTargetUser(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Send bond request</DialogTitle>
            <DialogDescription>
              Connect with <strong>{targetUser?.name}</strong> ( @
              {targetUser?.username ?? "unknown"}).
            </DialogDescription>
          </DialogHeader>

          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border p-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-medium">
                Exclusive Bond
              </div>
              <p className="text-xs text-muted-foreground">
                Once accepted, {targetUser?.name} won&apos;t be able to send or
                receive other bond requests.
              </p>
            </div>
            <Switch
              checked={requestExclusive}
              onCheckedChange={setRequestExclusive}
              aria-label="Send as Exclusive Bond"
            />
          </label>

          <DialogFooter className="flex gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setTargetUser(null)}>
              Cancel
            </Button>
            <Button
              disabled={!targetUser || busyId === targetUser.id}
              onClick={async () => {
                if (!targetUser) return;
                const user = targetUser;
                setTargetUser(null);
                await run(user.id, () =>
                  sendBondRequest({
                    data: { receiverId: user.id, exclusive: requestExclusive },
                  }),
                );
              }}
            >
              Send Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
