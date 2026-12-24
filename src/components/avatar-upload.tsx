import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Alert, AlertDescription } from "#/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import {
  getAvatarUploadUrl,
  getMyAvatarUrl,
  saveUserAvatar,
} from "#/functions/avatar.functions";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const MY_AVATAR_QUERY_KEY = ["my-avatar"] as const;

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

type AvatarUploadProps = {
  userName: string;
  initialImageUrl?: string | null;
  showUploadControls?: boolean;
};

export function AvatarUpload({
  userName,
  initialImageUrl,
  showUploadControls = true,
}: AvatarUploadProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "uploading">("idle");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: MY_AVATAR_QUERY_KEY,
    queryFn: () => getMyAvatarUrl(),
    staleTime: 30 * 60 * 1000,
    initialData: initialImageUrl?.startsWith("http")
      ? { avatarUrl: initialImageUrl }
      : undefined,
  });

  const avatarUrl = data?.avatarUrl ?? null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setMessage(null);

    if (!ALLOWED_TYPES.includes(file.type as (typeof ALLOWED_TYPES)[number])) {
      setError("Please choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      setError("Image must be between 1 byte and 10 MB.");
      return;
    }

    setStatus("uploading");
    try {
      const { key, uploadUrl } = await getAvatarUploadUrl({
        data: {
          contentType: file.type as (typeof ALLOWED_TYPES)[number],
          contentLength: file.size,
        },
      });

      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type },
        body: file,
      });

      if (!uploadRes.ok) {
        throw new Error(`Storage upload failed (${uploadRes.status})`);
      }

      const { avatarUrl: freshUrl } = await saveUserAvatar({ data: { key } });
      queryClient.setQueryData(MY_AVATAR_QUERY_KEY, { avatarUrl: freshUrl });
      setMessage("Avatar updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload avatar");
      setMessage(null);
    } finally {
      setStatus("idle");
    }
  };

  if (!showUploadControls) {
    return (
      <Avatar className="size-12 shrink-0">
        {avatarUrl ? (
          <AvatarImage src={avatarUrl} alt={`${userName}'s avatar`} />
        ) : null}
        <AvatarFallback className="text-sm font-medium">
          {getInitials(userName) || "?"}
        </AvatarFallback>
      </Avatar>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <Avatar className="size-16">
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} alt={`${userName}'s avatar`} />
          ) : null}
          <AvatarFallback className="text-base font-medium">
            {getInitials(userName) || "?"}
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
            disabled={status !== "idle"}
            onClick={() => fileInputRef.current?.click()}
          >
            {status === "uploading" && <Spinner className="size-3.5" />}
            {status === "uploading" ? "Uploading..." : "Upload photo"}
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
  );
}
