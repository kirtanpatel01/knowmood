import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Alert, AlertDescription } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { Separator } from '#/components/ui/separator'
import { authClient } from '#/lib/auth-client'
import { getSessionUser, updateProfile } from '#/lib/auth.functions'
import { breakBond, getSpaceBondData } from '#/lib/bond.functions'

export const Route = createFileRoute('/profile')({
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
  component: ProfilePage,
})

function ProfilePage() {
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

  return (
    <main className="flex min-h-dvh items-center justify-center p-6 pt-20 pb-24 md:pt-20 md:pb-6">
      <div className="flex w-full max-w-md flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>
              Manage your account details and session.
            </CardDescription>
          </CardHeader>
          <CardContent>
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
                  <p className="font-medium">{user.name}</p>
                  <p className="text-muted-foreground">
                    @{user.username ?? '—'}
                  </p>
                  <p className="text-muted-foreground">{user.email}</p>
                </div>
                <Separator />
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
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={handleSignOut}
                  >
                    Sign out
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {activeBond?.partner && (
          <Card>
            <CardHeader>
              <CardTitle>Active Bond</CardTitle>
              <CardDescription>
                Bonded with {activeBond.partner.name} (@{activeBond.partner.username ?? '—'})
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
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
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  )
}
