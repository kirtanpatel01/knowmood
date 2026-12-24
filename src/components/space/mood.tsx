import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select";
import { updateMood } from "#/functions/bond.functions";

export const MOODS = [
  "happy",
  "sad",
  "angry",
  "bored",
  "dancing",
  "sleepy",
  "tired",
] as const;
export type Mood = (typeof MOODS)[number];

export const MOOD_IMAGE_URLS: Record<Mood, string> = {
  happy: "/moods/happy.webp",
  sad: "/moods/sad.webp",
  angry: "/moods/angry.webp",
  bored: "/moods/bored.webp",
  dancing: "/moods/dancing.webp",
  sleepy: "/moods/sleepy.webp",
  tired: "/moods/tired.webp",
};

export function MoodSticker({ mood }: { mood: string }) {
  const src = MOOD_IMAGE_URLS[mood as Mood] ?? MOOD_IMAGE_URLS.happy;
  return (
    <img
      src={src}
      alt={mood}
      width={88}
      height={88}
      loading="eager"
      decoding="async"
      fetchPriority="high"
      className="size-22 object-contain"
    />
  );
}

export function MoodIcon({ mood }: { mood: string }) {
  const src = MOOD_IMAGE_URLS[mood as Mood] ?? MOOD_IMAGE_URLS.happy;
  return (
    <img
      src={src}
      alt={mood}
      width={16}
      height={16}
      loading="eager"
      decoding="async"
      className="size-4 shrink-0 object-contain"
    />
  );
}

export function MoodSelector({ initialMood }: { initialMood: string }) {
  const router = useRouter();
  const [selectedMood, setSelectedMood] = useState(initialMood);
  const [isUpdating, setIsUpdating] = useState(false);

  const handleChange = async (next: string) => {
    setSelectedMood(next);
    setIsUpdating(true);
    try {
      await updateMood({ data: { mood: next as Mood } });
      await router.invalidate();
    } finally {
      setIsUpdating(false);
    }
  };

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
  );
}
