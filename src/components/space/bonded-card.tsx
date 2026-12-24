import { useLiveQuery } from "@neon/realtime-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { MoodSticker } from "#/components/space/mood";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";
import { sealedPartnerMoodQueryOptions } from "#/lib/queries";
import { getSealedPartnerMoodQuery } from "#/functions/realtime.functions";

export function BondedCard({
  partner,
}: {
  bondId?: number;
  partner: {
    id: string;
    name: string;
    username: string | null;
    mood: string;
  };
}) {
  const { data: sealedMoodQuery } = useSuspenseQuery(
    sealedPartnerMoodQueryOptions(partner.id)
  );

  const refreshMood = useCallback(
    () => getSealedPartnerMoodQuery({ data: { partnerId: partner.id } }),
    [partner.id]
  );
  const { data: liveMoodRows } = useLiveQuery(sealedMoodQuery, {
    refreshQuery: refreshMood,
  });
  const currentMood = liveMoodRows?.[0]?.mood ?? partner.mood;

  return (
    <div className="w-full max-w-md md:max-w-none">
      <Card>
        <CardHeader>
          <div className="text-center">
            <CardTitle>{partner.name}</CardTitle>
            <CardDescription>@{partner.username ?? "—"}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center gap-2 py-2">
            <MoodSticker mood={currentMood} />
            <span className="text-lg font-medium">
              {currentMood.charAt(0).toUpperCase() + currentMood.slice(1)}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
