import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { updateMood } from "#/functions/bond.functions";
import { cn } from "#/lib/utils";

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
  const queryClient = useQueryClient();
  const [selectedMood, setSelectedMood] = useState(initialMood);
  const [pendingMood, setPendingMood] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedMood(initialMood);
  }, [initialMood]);

  const handleSelect = async (next: Mood) => {
    if (next === selectedMood && !pendingMood) return;
    const previous = selectedMood;
    setError(null);
    setSelectedMood(next);
    setPendingMood(next);

    try {
      await updateMood({ data: { mood: next } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["space-bond"] }),
        router.invalidate(),
      ]);
    } catch (err) {
      setSelectedMood(previous);
      setError(err instanceof Error ? err.message : "Failed to update mood");
    } finally {
      setPendingMood(null);
    }
  };

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Your mood</span>
        <span className="font-medium capitalize text-foreground">
          {pendingMood ? `Updating to ${pendingMood}...` : selectedMood}
        </span>
      </div>

      <fieldset
        aria-label="Your mood"
        className="m-0 flex flex-wrap justify-center gap-2 border-0 p-0"
      >
        {MOODS.map((m) => {
          const isSelected = selectedMood === m;
          const label = m.charAt(0).toUpperCase() + m.slice(1);
          return (
            <button
              key={m}
              type="button"
              aria-pressed={isSelected}
              disabled={Boolean(pendingMood)}
              onClick={() => void handleSelect(m)}
              className={cn(
                "flex w-[calc(25%-0.375rem)] min-w-[62px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1.5 py-2.5 transition-all active:scale-95 disabled:opacity-60",
                isSelected
                  ? "border-primary bg-primary/10 text-foreground ring-2 ring-primary/30"
                  : "border-border/60 bg-background/60 text-muted-foreground hover:border-border hover:bg-accent hover:text-foreground"
              )}
            >
              <img
                src={MOOD_IMAGE_URLS[m]}
                alt={label}
                width={36}
                height={36}
                loading="eager"
                decoding="async"
                className="size-9 object-contain"
              />
              <span className="text-[11px] leading-none font-medium">
                {label}
              </span>
            </button>
          );
        })}
      </fieldset>

      {error && (
        <p className="text-center text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}
