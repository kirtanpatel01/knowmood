import { useEffect, useRef, useState } from 'react'
import { Alert, AlertDescription } from '#/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '#/components/ui/avatar'
import { Button } from '#/components/ui/button'
import {
  getAvatarUploadUrl,
  getMyAvatarUrl,
  saveUserAvatar,
} from '#/lib/avatar.functions'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
const MAX_BYTES = 10 * 1024 * 1024 // 10 MB

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

type AvatarUploadProps = {
  userName: string
  initialImageUrl?: string | null
}

export function AvatarUpload({ userName, initialImageUrl }: AvatarUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialImageUrl?.startsWith('http') ? initialImageUrl : null,
  )
  const [status, setStatus] = useState<'idle' | 'uploading'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    const loadAvatar = async () => {
      try {
        const data = await getMyAvatarUrl()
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

    setStatus('uploading')
    try {
      const { key, uploadUrl } = await getAvatarUploadUrl({
        data: {
          contentType: file.type as (typeof ALLOWED_TYPES)[number],
          contentLength: file.size,
        },
      })

      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'content-type': file.type },
        body: file,
      })

      if (!uploadRes.ok) {
        throw new Error(`Storage upload failed (${uploadRes.status})`)
      }

      const { avatarUrl: freshUrl } = await saveUserAvatar({ data: { key } })
      setAvatarUrl(freshUrl)
      setMessage('Avatar updated.')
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
            {status === 'uploading' ? 'Uploading...' : 'Upload photo'}
          </Button>
          <p className="text-xs text-muted-foreground">
            JPEG, PNG, or WebP up to 10 MB.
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
