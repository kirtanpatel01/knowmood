import { useLiveQuery } from '@neon/realtime-react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useCallback, useState } from 'react'
import { MoodSticker } from '#/components/space/mood'
import { Alert, AlertDescription } from '#/components/ui/alert'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import { breakBond } from '#/lib/bond.functions'
import { sealedPartnerMoodQueryOptions } from '#/lib/queries'
import { getSealedPartnerMoodQuery } from '#/lib/realtime.functions'

export function BondedCard({
  bondId,
  partner,
}: {
  bondId: number
  partner: {
    id: string
    name: string
    username: string | null
    mood: string
  }
}) {
  const router = useRouter()
  const [isBreaking, setIsBreaking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { data: sealedMoodQuery } = useSuspenseQuery(
    sealedPartnerMoodQueryOptions(partner.id),
  )

  const refreshMood = useCallback(
    () => getSealedPartnerMoodQuery({ data: { partnerId: partner.id } }),
    [partner.id],
  )
  const { data: liveMoodRows } = useLiveQuery(sealedMoodQuery, {
    refreshQuery: refreshMood,
  })
  const currentMood = liveMoodRows?.[0]?.mood ?? partner.mood

  const handleBreakBond = async () => {
    setError(null)
    setIsBreaking(true)
    try {
      await breakBond({ data: { bondId } })
      await router.invalidate()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to break bond')
    } finally {
      setIsBreaking(false)
    }
  }

  return (
    <div className="w-full max-w-md">
      <Card>
        <CardHeader>
          <div className="text-center">
            <CardTitle>{partner.name}</CardTitle>
            <CardDescription>@{partner.username ?? '—'}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4">
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            </div>
          )}
          <div className="flex flex-col items-center justify-center gap-2 py-2">
            <MoodSticker mood={currentMood} />
            <span className="text-lg font-medium">
              {currentMood.charAt(0).toUpperCase() + currentMood.slice(1)}
            </span>
          </div>
        </CardContent>
        <CardFooter>
          <div className="flex w-full justify-center">
            <Button variant="destructive" disabled={isBreaking} onClick={handleBreakBond}>
              Break Bond
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}
