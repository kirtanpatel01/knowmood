import { useEffect, useState } from 'react'
import { Alert, AlertDescription } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import {
  deletePushSubscription,
  getVapidPublicKey,
  savePushSubscription,
} from '#/lib/bond.functions'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function PushNotificationsToggle() {
  const [supported, setSupported] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return
    }
    setSupported(true)
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(Boolean(sub)))
      .catch(() => {})
  }, [])

  const handleToggle = async () => {
    setError(null)
    setBusy(true)
    try {
      const reg = await navigator.serviceWorker.ready
      if (subscribed) {
        const sub = await reg.pushManager.getSubscription()
        if (sub) {
          await deletePushSubscription({ data: { endpoint: sub.endpoint } })
          await sub.unsubscribe()
        }
        setSubscribed(false)
      } else {
        const permission = await Notification.requestPermission()
        if (permission !== 'granted') {
          setError('Notification permission was denied.')
          return
        }
        const publicKey = await getVapidPublicKey()
        if (!publicKey) {
          setError('Push notifications are not configured on the server.')
          return
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        })
        const json = sub.toJSON()
        if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
          throw new Error('Invalid push subscription returned by browser')
        }
        await savePushSubscription({
          data: {
            endpoint: json.endpoint,
            keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
          },
        })
        setSubscribed(true)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to update notification settings',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-semibold">Push Notifications</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {supported
            ? 'Get notified on this device when your partner changes their mood.'
            : 'Push notifications require a supported browser (or installing the app on iOS).'}
        </p>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {supported && (
        <Button
          size="sm"
          variant={subscribed ? 'outline' : 'default'}
          disabled={busy}
          onClick={handleToggle}
        >
          {subscribed ? 'Disable Notifications' : 'Enable Notifications'}
        </Button>
      )}
    </section>
  )
}
