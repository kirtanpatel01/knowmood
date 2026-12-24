import { Check, Copy, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { MOODS, MoodIcon } from "#/components/space/mood";
import { Alert, AlertDescription } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import {
  generateMoodToken,
  getMoodToken,
  revokeMoodToken,
} from "#/functions/mood.functions";

interface TokenInfo {
  token: string;
  createdAt: Date | string;
  lastUsedAt: Date | string | null;
}

export function QuickMoodLinks() {
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    getMoodToken()
      .then((res) => setTokenInfo(res))
      .catch(() => setError("Failed to load quick-mood shortcut token."))
      .finally(() => setLoading(false));
  }, []);

  const handleGenerate = async () => {
    setError(null);
    setBusy(true);
    try {
      const saved = await generateMoodToken();
      setTokenInfo(saved);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate token."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setError(null);
    setBusy(true);
    try {
      await revokeMoodToken();
      setTokenInfo(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke token.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      setError("Could not copy to clipboard.");
    }
  };

  return (
    <section className="space-y-3 px-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Quick-Mood Shortcuts</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Update your mood directly from iOS Shortcuts, Siri, Android Tasker,
            or a home-screen bookmark without opening the app.
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-3.5" />
          <span>Loading shortcut settings...</span>
        </div>
      ) : !tokenInfo ? (
        <Button size="sm" disabled={busy} onClick={handleGenerate}>
          {busy && <Spinner className="size-3.5" />}
          Generate Personal Link
        </Button>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MOODS.map((m) => {
              const label = m.charAt(0).toUpperCase() + m.slice(1);
              const url = `${origin}/api/mood?token=${tokenInfo.token}&mood=${m}`;
              const isCopied = copiedKey === `mood-${m}`;
              return (
                <Button
                  key={m}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="justify-between gap-2"
                  onClick={() => copyText(`mood-${m}`, url)}
                >
                  <span className="flex items-center gap-1.5">
                    <MoodIcon mood={m} />
                    {label}
                  </span>
                  {isCopied ? (
                    <Check className="size-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="size-3.5 text-muted-foreground" />
                  )}
                </Button>
              );
            })}
          </div>

          <div className="rounded-md border border-border bg-muted/40 p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">
                API / Siri Shortcut (POST)
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-xs"
                onClick={() => copyText("token", tokenInfo.token)}
              >
                {copiedKey === "token" ? (
                  <>
                    <Check className="mr-1 size-3 text-emerald-500" />
                    Copied Token
                  </>
                ) : (
                  <>
                    <Copy className="mr-1 size-3" />
                    Copy Token
                  </>
                )}
              </Button>
            </div>
            <p className="break-all font-mono text-muted-foreground">
              POST {origin}/api/mood
            </p>
            <p className="font-mono text-muted-foreground">
              Header: Authorization: Bearer &lt;token&gt;
            </p>
            <p className="font-mono text-muted-foreground">
              JSON: {`{"mood": "happy"}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={handleGenerate}
            >
              {busy ? (
                <Spinner className="size-3.5" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              Regenerate Link
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={handleRevoke}
            >
              <Trash2 className="size-3.5" />
              Revoke
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
