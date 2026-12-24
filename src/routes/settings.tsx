import { useQueryClient } from "@tanstack/react-query";
import {
  createFileRoute,
  redirect,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { useState } from "react";
import { AvatarUpload } from "#/components/avatar-upload";
import { CheckInReminders } from "#/components/check-in-reminders";
import { PageContainer } from "#/components/page-container";
import { PushNotificationsToggle } from "#/components/push-notifications-toggle";
import { Alert, AlertDescription } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Separator } from "#/components/ui/separator";
import { Spinner } from "#/components/ui/spinner";
import { authClient } from "#/lib/auth-client";
import { updateProfile } from "#/functions/auth.functions";
import { breakBond, submitFeedback } from "#/functions/bond.functions";
import { sessionUserQueryOptions, spaceBondQueryOptions } from "#/lib/queries";

export const Route = createFileRoute("/settings")({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(
      sessionUserQueryOptions
    );
    if (!user) {
      throw redirect({ to: "/login" });
    }
  },
  loader: async ({ context }) => {
    const [user, bondData] = await Promise.all([
      context.queryClient.ensureQueryData(sessionUserQueryOptions),
      context.queryClient.ensureQueryData(spaceBondQueryOptions),
    ]);
    if (!user) {
      throw redirect({ to: "/login" });
    }
    return { user, activeBond: bondData.activeBond };
  },
  component: SettingsPage,
});

function SettingsPage() {
  const { user, activeBond } = Route.useLoaderData();
  const router = useRouter();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isBreaking, setIsBreaking] = useState(false);
  const [bondError, setBondError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [email, setEmail] = useState(user.email);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSent, setFeedbackSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      await updateProfile({ data: { name, username, email } });
      await router.invalidate();
      setIsEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    await authClient.signOut();
    queryClient.clear();
    await router.invalidate();
    await navigate({ to: "/login" });
  };

  const handleBreakBond = async () => {
    if (!activeBond) return;
    setBondError(null);
    setIsBreaking(true);
    try {
      await breakBond({ data: { bondId: activeBond.bondId } });
      await router.invalidate();
    } catch (err) {
      setBondError(err instanceof Error ? err.message : "Failed to break bond");
    } finally {
      setIsBreaking(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setFeedbackSent(false);
    setIsSendingFeedback(true);
    try {
      await submitFeedback({ data: { message: feedbackMessage } });
      setFeedbackMessage("");
      setFeedbackSent(true);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : "Failed to send feedback"
      );
    } finally {
      setIsSendingFeedback(false);
    }
  };

  return (
    <PageContainer>
      <section className="space-y-3 px-4">
        <h2 className="text-base font-semibold">Profile</h2>
        {isEditing ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <AvatarUpload userName={user.name} initialImageUrl={user.image} />
            <FieldGroup>
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <Field>
                <FieldLabel htmlFor="profile-name">Name</FieldLabel>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="profile-username">Username</FieldLabel>
                <Input
                  id="profile-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="profile-email">Email</FieldLabel>
                <Input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={isSaving}>
                  {isSaving && <Spinner className="size-3.5" />}
                  Save
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </Button>
              </div>
            </FieldGroup>
          </form>
        ) : (
          <div className="flex items-end justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <AvatarUpload
                userName={user.name}
                initialImageUrl={user.image}
                showUploadControls={false}
              />
              <div className="min-w-0 space-y-0.5 text-sm">
                <div className="flex items-baseline gap-2">
                  <p className="truncate text-base font-medium">{user.name}</p>
                  <p className="truncate text-muted-foreground">
                    @{user.username ?? "—"}
                  </p>
                </div>
                <p className="truncate text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setError(null);
                  setName(user.name);
                  setUsername(user.username ?? "");
                  setEmail(user.email);
                  setIsEditing(true);
                }}
              >
                Edit
              </Button>
              <Button size="sm" variant="destructive" onClick={handleSignOut}>
                Sign out
              </Button>
            </div>
          </div>
        )}
      </section>

      {activeBond?.partner && (
        <>
          <Separator className="my-4" />
          <section className="space-y-3 px-4">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-base font-semibold">Active Bond</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Bonded with {activeBond.partner.name} (@
                  {activeBond.partner.username ?? "—"})
                </p>
              </div>
              <Button
                size="sm"
                variant="destructive"
                className="shrink-0"
                disabled={isBreaking}
                onClick={handleBreakBond}
              >
                {isBreaking && <Spinner className="size-3.5" />}
                Break Bond
              </Button>
            </div>
            {bondError && (
              <Alert variant="destructive">
                <AlertDescription>{bondError}</AlertDescription>
              </Alert>
            )}
          </section>
        </>
      )}

      <Separator className="my-4" />
      <PushNotificationsToggle />

      <Separator className="my-4" />
      <CheckInReminders />

      <Separator className="my-4" />
      <section className="space-y-3 px-4">
        <div>
          <h2 className="text-base font-semibold">Feedback</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Share a suggestion or report a bug.
          </p>
        </div>
        <form onSubmit={handleFeedbackSubmit} className="space-y-3">
          {feedbackError && (
            <Alert variant="destructive">
              <AlertDescription>{feedbackError}</AlertDescription>
            </Alert>
          )}
          {feedbackSent && (
            <Alert>
              <AlertDescription>Thanks for your feedback!</AlertDescription>
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor="feedback-message" className="sr-only">
              Feedback
            </FieldLabel>
            <textarea
              id="feedback-message"
              rows={3}
              value={feedbackMessage}
              onChange={(e) => setFeedbackMessage(e.target.value)}
              placeholder="Write your feedback..."
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </Field>
          <Button type="submit" size="sm" disabled={isSendingFeedback}>
            {isSendingFeedback && <Spinner className="size-3.5" />}
            Send Feedback
          </Button>
        </form>
      </section>
    </PageContainer>
  );
}
