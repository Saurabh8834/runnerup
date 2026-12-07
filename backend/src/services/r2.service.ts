import {
  DeleteObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";

let cachedClient: S3Client | null = null;

function resolveR2Endpoint(): string {
  if (env.r2Endpoint) {
    return env.r2Endpoint;
  }
  return `https://${env.r2AccountId}.r2.cloudflarestorage.com`;
}

/**
 * True when all required Cloudflare R2 environment variables are configured.
 */
export function isR2Configured(): boolean {
  return Boolean(
    (env.r2AccountId || env.r2Endpoint) &&
      env.r2AccessKeyId &&
      env.r2SecretAccessKey &&
      env.r2BucketName &&
      env.r2PublicUrl,
  );
}

function getR2Client(): S3Client {
  if (!isR2Configured()) {
    throw new ApiError(503, "Object storage is not configured (Cloudflare R2)");
  }
  if (!cachedClient) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint: resolveR2Endpoint(),
      credentials: {
        accessKeyId: env.r2AccessKeyId,
        secretAccessKey: env.r2SecretAccessKey,
      },
    });
  }
  return cachedClient;
}

export interface R2UploadResult {
  url: string;
  key: string;
  bytes: number;
}

/**
 * Upload an image buffer to Cloudflare R2 and return its public CDN URL.
 */
export async function uploadBufferToR2(params: {
  buffer: Buffer;
  key: string;
  contentType: string;
  cacheControl?: string;
}): Promise<R2UploadResult> {
  const client = getR2Client();
  const cleanKey = params.key.replace(/^\/+/, "");

  await client.send(
    new PutObjectCommand({
      Bucket: env.r2BucketName,
      Key: cleanKey,
      Body: params.buffer,
      ContentType: params.contentType,
      CacheControl: params.cacheControl ?? "public, max-age=31536000, immutable",
    }),
  );

  return {
    url: `${env.r2PublicUrl}/${cleanKey}`,
    key: cleanKey,
    bytes: params.buffer.length,
  };
}

/**
 * Delete an object from Cloudflare R2 by key.
 */
export async function deleteObjectFromR2(key: string): Promise<void> {
  const client = getR2Client();
  const cleanKey = key.replace(/^\/+/, "");
  await client.send(
    new DeleteObjectCommand({
      Bucket: env.r2BucketName,
      Key: cleanKey,
    }),
  );
}

/**
 * Verify connectivity and credentials against the configured R2 bucket.
 */
export async function pingR2(): Promise<{ bucket: string; endpoint: string }> {
  const client = getR2Client();
  await client.send(new HeadBucketCommand({ Bucket: env.r2BucketName }));
  return {
    bucket: env.r2BucketName,
    endpoint: resolveR2Endpoint(),
  };
}
