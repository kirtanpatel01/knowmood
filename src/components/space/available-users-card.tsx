import { useRouter } from "@tanstack/react-router";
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
import { ScrollArea } from "#/components/ui/scroll-area";
import { sendBondRequest } from "#/functions/bond.functions";

export function AvailableUsersCard({
  users,
  canSendRequest,
  pendingReceiverId,
  incomingRequesterIds,
}: {
  users: Array<{
    id: string;
    name: string;
    username: string | null;
  }>;
  canSendRequest: boolean;
  pendingReceiverId: string | null;
  incomingRequesterIds: string[];
}) {
  const router = useRouter();
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAddUser = async (receiverId: string) => {
    setError(null);
    setBusyUserId(receiverId);
    try {
      await sendBondRequest({ data: { receiverId } });
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send request");
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Available Users</CardTitle>
        <CardDescription>
          Users who haven&apos;t made a bond yet
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="mb-4">
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </div>
        )}
        <div className="h-72">
          <ScrollArea>
            {users.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No users available</EmptyTitle>
                  <EmptyDescription>
                    Everyone else is currently bonded.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="space-y-3 pr-4">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <div>
                      <p>{u.name}</p>
                      <p className="text-sm text-muted-foreground">
                        @{u.username ?? "unknown"}
                      </p>
                    </div>
                    {pendingReceiverId === u.id ? (
                      <Badge variant="secondary">Pending</Badge>
                    ) : incomingRequesterIds.includes(u.id) ? (
                      <Badge variant="secondary">Requested you</Badge>
                    ) : !canSendRequest ? (
                      <Badge variant="outline">Unavailable</Badge>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busyUserId === u.id}
                        onClick={() => handleAddUser(u.id)}
                      >
                        {busyUserId === u.id ? "Sending..." : "Add"}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>
      </CardContent>
    </Card>
  );
}
