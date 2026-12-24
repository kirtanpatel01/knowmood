import { queryOptions } from "@tanstack/react-query";
import { getSessionUser } from "#/functions/auth.functions";
import { getSpaceBondData } from "#/functions/bond.functions";
import { getPartnerMoodHistory } from "#/functions/mood.functions";
import {
  getSealedBondsQuery,
  getSealedNotificationsQuery,
  getSealedPartnerMoodQuery,
} from "#/functions/realtime.functions";

export const sessionUserQueryOptions = queryOptions({
  queryKey: ["session-user"],
  queryFn: () => getSessionUser(),
  staleTime: 5 * 60_000,
});

export const spaceBondQueryOptions = queryOptions({
  queryKey: ["space-bond"],
  queryFn: () => getSpaceBondData(),
  staleTime: 5 * 60_000,
});

export const partnerMoodHistoryQueryOptions = queryOptions({
  queryKey: ["partner-mood-history"],
  queryFn: () => getPartnerMoodHistory(),
  staleTime: 60_000,
});

export const sealedNotificationsQueryOptions = queryOptions({
  queryKey: ["sealed-notifications"],
  queryFn: () => getSealedNotificationsQuery(),
  staleTime: Infinity,
  refetchOnWindowFocus: false,
});

export const sealedBondsQueryOptions = queryOptions({
  queryKey: ["sealed-bonds"],
  queryFn: () => getSealedBondsQuery(),
  staleTime: Infinity,
  refetchOnWindowFocus: false,
});

export function sealedPartnerMoodQueryOptions(partnerId: string) {
  return queryOptions({
    queryKey: ["sealed-partner-mood", partnerId],
    queryFn: () => getSealedPartnerMoodQuery({ data: { partnerId } }),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}
