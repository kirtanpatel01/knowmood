import { useLiveQuery } from "@neon/realtime-react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useRef } from "react";
import { sealedBondsQueryOptions } from "#/lib/queries";
import { getSealedBondsQuery } from "#/functions/realtime.functions";

export function LiveBondsWatcher() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: sealedBonds } = useSuspenseQuery(sealedBondsQueryOptions);

  const refreshBonds = useCallback(() => getSealedBondsQuery(), []);
  const { data: liveBonds } = useLiveQuery(sealedBonds, {
    refreshQuery: refreshBonds,
  });
  const prevBondsRef = useRef<string | null>(null);

  useEffect(() => {
    if (!liveBonds) return;
    const serialized = JSON.stringify(liveBonds);
    if (prevBondsRef.current !== null && prevBondsRef.current !== serialized) {
      queryClient.invalidateQueries({ queryKey: ["space-bond"] });
      router.invalidate();
    }
    prevBondsRef.current = serialized;
  }, [liveBonds, queryClient, router]);

  return null;
}
