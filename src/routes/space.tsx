import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { BondedCard } from "#/components/space/bonded-card";
import { MoodSelector } from "#/components/space/mood";
import { Button } from "#/components/ui/button";
import { Card, CardContent } from "#/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "#/components/ui/empty";
import { Spinner } from "#/components/ui/spinner";
import { LiveBondsWatcher } from "#/hooks/use-live-bonds";
import { getSessionUser } from "#/functions/auth.functions";
import {
  sealedBondsQueryOptions,
  sealedNotificationsQueryOptions,
  sealedPartnerMoodQueryOptions,
  sessionUserQueryOptions,
  spaceBondQueryOptions,
} from "#/lib/queries";

export const Route = createFileRoute("/space")({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(
      sessionUserQueryOptions
    );
    if (!user) {
      throw redirect({ to: "/login" });
    }
  },
  loader: async ({ context }) => {
    const [bondData] = await Promise.all([
      context.queryClient.ensureQueryData(spaceBondQueryOptions),
      context.queryClient.ensureQueryData(sealedNotificationsQueryOptions),
      context.queryClient.ensureQueryData(sealedBondsQueryOptions),
    ]);
    if (bondData.activeBond?.partner) {
      await context.queryClient.ensureQueryData(
        sealedPartnerMoodQueryOptions(bondData.activeBond.partner.id)
      );
    }
    return bondData;
  },
  pendingComponent: () => (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Spinner />
    </main>
  ),
  component: SpacePage,
});

function SpacePage() {
  const { data: bondData } = useSuspenseQuery(spaceBondQueryOptions);

  return (
    <main className="flex min-h-dvh items-center justify-center p-6 pt-20 pb-24 md:pt-20 md:pb-6">
      <LiveBondsWatcher />
      {bondData.activeBond?.partner ? (
        <div className="grid w-full max-w-4xl grid-cols-1 items-center gap-6 md:grid-cols-[1.6fr_1fr]">
          <div className="flex justify-center">
            <BondedCard
              bondId={bondData.activeBond.bondId}
              partner={bondData.activeBond.partner}
            />
          </div>

          <Card className="mx-auto w-full max-w-xs">
            <CardContent className="flex items-center justify-center">
              <MoodSelector initialMood={bondData.currentUserMood} />
            </CardContent>
          </Card>
        </div>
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
  );
}
