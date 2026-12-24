import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "#/components/ui/alert";
import { Spinner } from "#/components/ui/spinner";
import { Switch } from "#/components/ui/switch";
import {
  getCheckInReminders,
  saveCheckInReminders,
} from "#/functions/bond.functions";

interface ReminderSettings {
  timezone: string;
  morningEnabled: boolean;
  morningTime: string;
  noonEnabled: boolean;
  noonTime: string;
  eveningEnabled: boolean;
  eveningTime: string;
  nightEnabled: boolean;
  nightTime: string;
}

const SLOTS = [
  {
    key: "morning",
    label: "Morning",
    enabledKey: "morningEnabled",
    timeKey: "morningTime",
  },
  {
    key: "noon",
    label: "Noon",
    enabledKey: "noonEnabled",
    timeKey: "noonTime",
  },
  {
    key: "evening",
    label: "Evening",
    enabledKey: "eveningEnabled",
    timeKey: "eveningTime",
  },
  {
    key: "night",
    label: "Night",
    enabledKey: "nightEnabled",
    timeKey: "nightTime",
  },
] as const;

export function CheckInReminders() {
  const [settings, setSettings] = useState<ReminderSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const detectedTz =
      Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    getCheckInReminders()
      .then((data) => {
        setSettings({
          ...data,
          timezone:
            data.timezone === "UTC" && detectedTz !== "UTC"
              ? detectedTz
              : data.timezone,
        });
      })
      .catch(() => setError("Failed to load reminder schedule."))
      .finally(() => setLoading(false));
  }, []);

  const persist = async (next: ReminderSettings, previous: ReminderSettings) => {
    setError(null);
    setSettings(next);
    setSaving(true);
    try {
      const saved = await saveCheckInReminders({ data: next });
      setSettings(saved);
    } catch (err) {
      setSettings(previous);
      setError(
        err instanceof Error ? err.message : "Failed to save reminder settings."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-3 px-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Check-in Reminders</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Gentle daily push reminders if you haven&apos;t updated your mood in
            the last 2 hours.
            {settings?.timezone ? ` (${settings.timezone})` : ""}
          </p>
        </div>
        {saving && <Spinner className="mt-1 size-4 shrink-0" />}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-3.5" />
          <span>Loading reminder schedule...</span>
        </div>
      ) : settings ? (
        <div className="divide-y divide-border rounded-lg border border-border">
          {SLOTS.map((slot) => {
            const enabled = settings[slot.enabledKey];
            const timeValue = settings[slot.timeKey];
            return (
              <div
                key={slot.key}
                className="flex items-center justify-between gap-3 px-3 py-2.5"
              >
                <span className="text-sm font-medium">{slot.label}</span>
                <div className="flex items-center gap-3">
                  <input
                    type="time"
                    aria-label={`${slot.label} reminder time`}
                    value={timeValue}
                    disabled={!enabled}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (!value) return;
                      void persist(
                        { ...settings, [slot.timeKey]: value },
                        settings
                      );
                    }}
                    className="h-8 rounded-md border border-input bg-transparent px-2 text-xs text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[2px] focus-visible:ring-ring/50 disabled:opacity-40"
                  />
                  <Switch
                    checked={enabled}
                    aria-label={`Toggle ${slot.label.toLowerCase()} reminder`}
                    onCheckedChange={(checked) => {
                      void persist(
                        { ...settings, [slot.enabledKey]: checked },
                        settings
                      );
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
