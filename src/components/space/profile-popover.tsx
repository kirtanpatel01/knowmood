import { useNavigate, useRouter } from '@tanstack/react-router'
import { User } from 'lucide-react'
import { useState } from 'react'
import { Alert, AlertDescription } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover'
import { Separator } from '#/components/ui/separator'
import { authClient } from '#/lib/auth-client'
import { updateProfile } from '#/lib/auth.functions'

export function ProfilePopover({
  user,
}: {
  user: {
    name: string
    username?: string | null
    email: string
  }
}) {
  const router = useRouter()
  const navigate = useNavigate()
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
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
    await navigate({ to: '/login' })
  }

  return (
    <div className="fixed top-4 right-4 z-50">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Profile">
            <User />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end">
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
            <div className="space-y-3">
              <div className="space-y-1 text-sm">
                <p className="font-medium">{user.name}</p>
                <p className="text-muted-foreground">@{user.username ?? '—'}</p>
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
                <Button size="sm" variant="destructive" onClick={handleSignOut}>
                  Sign out
                </Button>
              </div>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}
