import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { AvatarUpload } from '#/components/avatar-upload'
import { PushNotificationsToggle } from '#/components/push-notifications-toggle'
import { Alert, AlertDescription } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { Separator } from '#/components/ui/separator'
import { authClient } from '#/lib/auth-client'
import { getSessionUser, updateProfile } from '#/lib/auth.functions'
import {
  breakBond,
  getSpaceBondData,
  submitFeedback,
} from '#/lib/bond.functions'

export const Route = createFileRoute('/settings')({
  loader: async () => {
    const [user, bondData] = await Promise.all([
      getSessionUser(),
      getSpaceBondData(),
    ])
    if (!user) {
      throw new Response('Unauthorized', { status: 401 })
    }
    return { user, activeBond: bondData.activeBond }
  },
  beforeLoad: async () => {
    const user = await getSessionUser()
    if (!user) {
      const { redirect } = await import('@tanstack/react-router')
      throw redirect({ to: '/login' })
    }
  },
  component: SettingsPage,
})

function SettingsPage() {
  const { user, activeBond } = Route.useLoaderData()
  const router = useRouter()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isBreaking, setIsBreaking] = useState(false)
  const [bondError, setBondError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState(user.name)
  const [username, setUsername] = useState(user.username ?? '')
  const [email, setEmail] = useState(user.email)
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const [isSendingFeedback, setIsSendingFeedback] = useState(false)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const [feedbackSent, setFeedbackSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsSaving(true)
    try {
      await updateProfile({ data: { name, username, email } })
      await router.invalidate()
      setIsEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSignOut = async () => {
    await authClient.signOut()
    queryClient.clear()
    await router.invalidate()
    await navigate({ to: '/login' })
  }

  const handleBreakBond = async () => {
    if (!activeBond) return
    setBondError(null)
    setIsBreaking(true)
    try {
      await breakBond({ data: { bondId: activeBond.bondId } })
      await router.invalidate()
    } catch (err) {
      setBondError(err instanceof Error ? err.message : 'Failed to break bond')
    } finally {
      setIsBreaking(false)
    }
  }

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFeedbackError(null)
    setFeedbackSent(false)
    setIsSendingFeedback(true)
    try {
      await submitFeedback({ data: { message: feedbackMessage } })
      setFeedbackMessage('')
      setFeedbackSent(true)
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Failed to send feedback',
      )
    } finally {
      setIsSendingFeedback(false)
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md px-6 pt-20 pb-24 md:pb-8">
      <header className="mb-8">
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your account, bond, notifications, and feedback.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-base font-semibold">Profile</h2>
        <AvatarUpload userName={user.name} initialImageUrl={user.image} />
        {isEditing ? (
          <form onSubmit={handleSubmit}>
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
          <div className="space-y-4">
            <div className="space-y-1 text-sm">
              <p className="text-base font-medium">{user.name}</p>
              <p className="text-muted-foreground">@{user.username ?? '—'}</p>
              <p className="text-muted-foreground">{user.email}</p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setError(null)
                  setName(user.name)
                  setUsername(user.username ?? '')
                  setEmail(user.email)
                  setIsEditing(true)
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
          <Separator className="my-8" />
          <section className="space-y-3">
            <div>
              <h2 className="text-base font-semibold">Active Bond</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Bonded with {activeBond.partner.name} (@{activeBond.partner.username ?? '—'})
              </p>
            </div>
            {bondError && (
              <Alert variant="destructive">
                <AlertDescription>{bondError}</AlertDescription>
              </Alert>
            )}
            <Button
              size="sm"
              variant="destructive"
              disabled={isBreaking}
              onClick={handleBreakBond}
            >
              Break Bond
            </Button>
          </section>
        </>
      )}

      <Separator className="my-8" />
      <PushNotificationsToggle />

      <Separator className="my-8" />
      <section className="space-y-3">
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
            Send Feedback
          </Button>
        </form>
      </section>
    </main>
  )
}
