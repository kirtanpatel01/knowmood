import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "#/db/index";
import { user } from "#/db/schema";
import { auth } from "#/lib/auth";

const BUCKET = "avatars";
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hmac(key: ArrayBuffer | Uint8Array, data: string) {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data));
}

async function sha256Hex(data: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(data)));
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodePath(path: string): string {
  return path.split("/").map(encodeRfc3986).join("/");
}

async function presignS3Url(options: {
  method: "GET" | "PUT";
  key: string;
  expiresIn: number;
  contentType?: string;
}): Promise<string> {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION ?? "us-east-2";
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error("Object Storage env vars (AWS_*) are not configured.");
  }

  const baseUrl = new URL(endpoint);
  const host = baseUrl.host;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const canonicalUri = encodePath(`/${BUCKET}/${options.key}`);

  const signedHeaders = options.contentType ? "content-type;host" : "host";
  const canonicalHeaders = options.contentType
    ? `content-type:${options.contentType}\nhost:${host}\n`
    : `host:${host}\n`;

  const queryParams: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(options.expiresIn)],
    ["X-Amz-SignedHeaders", signedHeaders],
  ];
  queryParams.sort(([a], [b]) => a.localeCompare(b));

  const canonicalQueryString = queryParams
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join("&");

  const canonicalRequest = [
    options.method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = await hmac(encoder.encode(`AWS4${secretAccessKey}`), dateStamp);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, "s3");
  const kSigning = await hmac(kService, "aws4_request");
  const signature = toHex(await hmac(kSigning, stringToSign));

  return `${baseUrl.origin}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}

async function requireSessionUser() {
  const headers = getRequestHeaders();
  const session = await auth.api.getSession({ headers });
  if (!session?.user) {
    throw new Error("Unauthorized");
  }
  return session.user;
}

export const getAvatarUploadUrl = createServerFn({ method: "POST" })
  .validator(
    z.object({
      contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      contentLength: z.number().int().min(1).max(MAX_BYTES),
    })
  )
  .handler(async ({ data }) => {
    const sessionUser = await requireSessionUser();
    const ext = EXT_BY_TYPE[data.contentType];
    const key = `avatars/${sessionUser.id}/${crypto.randomUUID()}.${ext}`;

    const uploadUrl = await presignS3Url({
      method: "PUT",
      key,
      expiresIn: 300,
      contentType: data.contentType,
    });

    return { key, uploadUrl, expiresIn: 300 };
  });

export const saveUserAvatar = createServerFn({ method: "POST" })
  .validator(
    z.object({
      key: z.string().min(1),
    })
  )
  .handler(async ({ data }) => {
    const sessionUser = await requireSessionUser();
    const expectedPrefix = `avatars/${sessionUser.id}/`;
    if (!data.key.startsWith(expectedPrefix)) {
      throw new Error("Invalid avatar key");
    }

    await db
      .update(user)
      .set({ image: data.key, updatedAt: new Date() })
      .where(eq(user.id, sessionUser.id));

    const avatarUrl = await presignS3Url({
      method: "GET",
      key: data.key,
      expiresIn: 3600,
    });

    return { avatarUrl, expiresIn: 3600 };
  });

export const getAvatarUrlsByUserIds = createServerFn({ method: "POST" })
  .validator(
    z.object({
      userIds: z.array(z.string().min(1)).max(50),
    })
  )
  .handler(async ({ data }) => {
    await requireSessionUser();
    if (data.userIds.length === 0)
      return { avatars: {} as Record<string, string> };

    const rows = await db
      .select({ id: user.id, image: user.image })
      .from(user)
      .where(inArray(user.id, data.userIds));

    const avatars: Record<string, string> = {};
    await Promise.all(
      rows.map(async (row) => {
        if (!row.image) return;
        if (
          row.image.startsWith("http://") ||
          row.image.startsWith("https://")
        ) {
          avatars[row.id] = row.image;
          return;
        }
        avatars[row.id] = await presignS3Url({
          method: "GET",
          key: row.image,
          expiresIn: 3600,
        });
      })
    );

    return { avatars };
  });

export const getMyAvatarUrl = createServerFn({ method: "GET" }).handler(
  async () => {
    const sessionUser = await requireSessionUser();
    const [row] = await db
      .select({ image: user.image })
      .from(user)
      .where(eq(user.id, sessionUser.id))
      .limit(1);

    const stored = row?.image;
    if (!stored) return { avatarUrl: null };

    if (stored.startsWith("http://") || stored.startsWith("https://")) {
      return { avatarUrl: stored };
    }

    const avatarUrl = await presignS3Url({
      method: "GET",
      key: stored,
      expiresIn: 3600,
    });

    return { avatarUrl };
  }
);
