import { useEffect, useRef, useState } from 'react'
import { Alert, AlertDescription } from '#/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import { authClient } from '#/lib/auth-client'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
const MAX_BYTES = 10 * 1024 * 1024 // 10 MB

const FUNCTION_URL = (
  import.meta.env.VITE_AVATAR_FUNCTION_URL as string | undefined
)?.replace(/\/$/, '')

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

async function getBearerToken(): Promise<string | null> {
  const client = authClient as {
    token?: () => Promise<{ data?: { token?: string } | null }>
  }
  if (typeof client.token === 'function') {
    const res = await client.token()
    return res?.data?.token ?? null
  }
  return null
}

type AvatarUploadProps = {
  userName: string
  initialImageUrl?: string | null
}

export function AvatarUpload({ userName, initialImageUrl }: AvatarUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialImageUrl ?? null,
  )
  const [status, setStatus] = useState<'idle' | 'uploading' | 'processing'>(
    'idle',
  )
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!FUNCTION_URL) return
    let cancelled = false

    const loadAvatar = async () => {
      try {
        const token = await getBearerToken()
        if (!token) return
        const res = await fetch(`${FUNCTION_URL}/avatar`, {
          headers: { authorization: `Bearer ${token}` },
        })
        if (!res.ok) return
        const data = (await res.json()) as { avatarUrl?: string }
        if (!cancelled && data.avatarUrl) {
          setAvatarUrl(data.avatarUrl)
        }
      } catch {
        // Silently ignore initial avatar fetch failures
      }
    }

    void loadAvatar()
    return () => {
      cancelled = true
    }
  }, [])

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setError(null)
    setMessage(null)

    if (!ALLOWED_TYPES.includes(file.type as (typeof ALLOWED_TYPES)[number])) {
      setError('Please choose a JPEG, PNG, or WebP image.')
      return
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      setError('Image must be between 1 byte and 10 MB.')
      return
    }
    if (!FUNCTION_URL) {
      setError(
        'Set VITE_AVATAR_FUNCTION_URL in .env.local to your deployed uploaduseravatar URL.',
      )
      return
    }

    setStatus('uploading')
    try {
      const token = await getBearerToken()
      if (!token) {
        throw new Error(
          'Unable to retrieve a Managed Better Auth JWT. Make sure Managed Better Auth is configured for authClient.',
        )
      }

      const presignRes = await fetch(`${FUNCTION_URL}/avatar/upload`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          contentType: file.type,
          contentLength: file.size,
        }),
      })

      if (!presignRes.ok) {
        const body = (await presignRes.json().catch(() => null)) as {
          error?: string
        } | null
        throw new Error(body?.error ?? `Upload URL request failed (${presignRes.status})`)
      }

      const { uploadUrl, headers } = (await presignRes.json()) as {
        uploadUrl: string
        headers: Record<string, string>
      }

      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'content-type': headers['content-type'] ?? file.type,
        },
        body: file,
      })

      if (!uploadRes.ok) {
        throw new Error(`Storage upload failed (${uploadRes.status})`)
      }

      setStatus('processing')
      setMessage('Photo uploaded. Cropping to a square avatar...')

      // Poll briefly for the storage trigger to finish cropping
      for (let attempt = 0; attempt < 6; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1500))
        const avatarRes = await fetch(`${FUNCTION_URL}/avatar`, {
          headers: { authorization: `Bearer ${token}` },
        })
        if (avatarRes.ok) {
          const data = (await avatarRes.json()) as { avatarUrl?: string }
          if (data.avatarUrl) {
            setAvatarUrl(data.avatarUrl)
            setMessage('Avatar updated.')
            break
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload avatar')
      setMessage(null)
    } finally {
      setStatus('idle')
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <Avatar className="size-16">
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} alt={`${userName}'s avatar`} />
          ) : null}
          <AvatarFallback className="text-base font-medium">
            {getInitials(userName) || '?'}
          </AvatarFallback>
        </Avatar>
        <div className="space-y-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={status !== 'idle'}
            onClick={() => fileInputRef.current?.click()}
          >
            {status === 'uploading'
              ? 'Uploading...'
              : status === 'processing'
                ? 'Processing...'
                : 'Upload photo'}
          </Button>
          <p className="text-xs text-muted-foreground">
            JPEG, PNG, or WebP up to 10 MB. Cropped to 512×512.
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {message && !error && (
        <Alert>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
