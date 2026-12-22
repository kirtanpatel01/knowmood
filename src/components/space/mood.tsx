import { useRouter } from '@tanstack/react-router'
import { Angry, Frown, Meh, Smile } from 'lucide-react'
import { useState } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { updateMood } from '#/functions/bond.functions'

export const MOODS = ['happy', 'sad', 'angry', 'bored'] as const
export type Mood = (typeof MOODS)[number]

const MOOD_EMOJI_URLS: Record<Mood, string> = {
  happy: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f604.svg',
  sad: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f622.svg',
  angry: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f621.svg',
  bored: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f971.svg',
}

export function MoodSticker({ mood }: { mood: string }) {
  const src = MOOD_EMOJI_URLS[mood as Mood] ?? MOOD_EMOJI_URLS.happy
  return <img src={src} alt={mood} width={88} height={88} />
}

export function MoodIcon({ mood }: { mood: string }) {
  switch (mood) {
    case 'happy':
      return <Smile />
    case 'sad':
      return <Frown />
    case 'angry':
      return <Angry />
    case 'bored':
      return <Meh />
    default:
      return <Smile />
  }
}

export function MoodSelector({ initialMood }: { initialMood: string }) {
  const router = useRouter()
  const [selectedMood, setSelectedMood] = useState(initialMood)
  const [isUpdating, setIsUpdating] = useState(false)

  const handleChange = async (next: string) => {
    setSelectedMood(next)
    setIsUpdating(true)
    try {
      await updateMood({ data: { mood: next as Mood } })
      await router.invalidate()
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="flex items-center justify-center gap-2">
      <span className="text-sm text-muted-foreground">Your mood:</span>
      <Select
        value={selectedMood}
        disabled={isUpdating}
        onValueChange={handleChange}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {MOODS.map((m) => (
            <SelectItem key={m} value={m}>
              <MoodIcon mood={m} />
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
