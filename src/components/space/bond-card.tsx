import { Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Alert, AlertDescription } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "#/components/ui/empty";
import { Separator } from "#/components/ui/separator";
import {
  breakBond,
  cancelBondRequest,
  respondToBondRequest,
} from "#/functions/bond.functions";

export function BondCard({
  activeBond,
  outgoingRequest,
  incomingRequests,
}: {
  activeBond: {
    bondId: number;
    partner: { name: string; username: string | null } | null;
  } | null;
  outgoingRequest: {
    bondId: number;
    receiver: { name: string; username: string | null } | null;
  } | null;
  incomingRequests: Array<{
    bondId: number;
    requester: { name: string; username: string | null };
  }>;
}) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAction = async (key: string, fn: () => Promise<unknown>) => {
    setError(null);
    setBusyKey(key);
    try {
      await fn();
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bond</CardTitle>
        <CardDescription>Connect with someone</CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="mb-4">
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </div>
        )}

        {activeBond?.partner ? (
          <div className="space-y-3">
            <Badge>Bonded</Badge>
            <div>
              <p>Name: {activeBond.partner.name}</p>
              <p>Username: {activeBond.partner.username ?? "—"}</p>
            </div>
            <div className="flex gap-2">
              <Button asChild>
                <Link to="/space">Go to Space</Link>
              </Button>
              <Button
                variant="destructive"
                disabled={busyKey === `break-${activeBond.bondId}`}
                onClick={() =>
                  runAction(`break-${activeBond.bondId}`, () =>
                    breakBond({ data: { bondId: activeBond.bondId } })
                  )
                }
              >
                Break Bond
              </Button>
            </div>
          </div>
        ) : outgoingRequest?.receiver ? (
          <div className="space-y-3">
            <Badge variant="secondary">Pending</Badge>
            <div>
              <p>Name: {outgoingRequest.receiver.name}</p>
              <p>Username: {outgoingRequest.receiver.username ?? "—"}</p>
            </div>
            <Button
              variant="outline"
              disabled={busyKey === `cancel-${outgoingRequest.bondId}`}
              onClick={() =>
                runAction(`cancel-${outgoingRequest.bondId}`, () =>
                  cancelBondRequest({
                    data: { bondId: outgoingRequest.bondId },
                  })
                )
              }
            >
              Cancel Request
            </Button>
          </div>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No bond yet</EmptyTitle>
              <EmptyDescription>
                You haven&apos;t made a bond with anyone yet.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {incomingRequests.length > 0 && (
          <div className="space-y-3 pt-4">
            <Separator />
            <p className="text-sm font-medium">Incoming Requests</p>
            <div className="space-y-3">
              {incomingRequests.map((req) => (
                <div
                  key={req.bondId}
                  className="flex items-center justify-between gap-2"
                >
                  <div>
                    <p>{req.requester.name}</p>
                    <p className="text-sm text-muted-foreground">
                      @{req.requester.username ?? "unknown"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={busyKey === `accept-${req.bondId}`}
                      onClick={() =>
                        runAction(`accept-${req.bondId}`, () =>
                          respondToBondRequest({
                            data: { bondId: req.bondId, action: "accept" },
                          })
                        )
                      }
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyKey === `reject-${req.bondId}`}
                      onClick={() =>
                        runAction(`reject-${req.bondId}`, () =>
                          respondToBondRequest({
                            data: { bondId: req.bondId, action: "reject" },
                          })
                        )
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
