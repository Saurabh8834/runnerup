import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { deleteObjectFromR2, isR2Configured, uploadBufferToR2 } from "./r2.service.js";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

const UPLOADS_ROOT = path.join(process.cwd(), "uploads");
const MAX_IMAGE_DIMENSION = 1200;
const WEBP_QUALITY = 76;

function ensureDir(dirPath: string) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function sanitizeSubfolder(subfolder: string): string {
  const cleaned = subfolder
    .replace(/^runnerup\/?/i, "")
    .replace(/[^a-zA-Z0-9/_-]/g, "")
    .replace(/\.\./g, "")
    .replace(/^\/+|\/+$/g, "");
  return cleaned || "proofs";
}

/**
 * Returns the public base URL for static local uploads on the server that actually stored the file.
 */
export function getPublicUploadsBaseUrl(requestBaseUrl?: string): string {
  if (process.env.API_PUBLIC_URL) {
    return process.env.API_PUBLIC_URL.replace(/\/+$/, "");
  }
  if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    return `https://${process.env.RAILWAY_PUBLIC_DOMAIN.replace(/^https?:\/\//i, "").replace(/\/+$/, "")}`;
  }
  if (requestBaseUrl && !requestBaseUrl.includes("localhost") && !requestBaseUrl.includes("127.0.0.1")) {
    return requestBaseUrl.replace(/\/+$/, "");
  }
  // Cloudflare tunnel forwards https://api.runnerup.in directly to the API
  return "https://api.runnerup.in";
}

/**
 * Derive the public origin (protocol + host) from an Express request so local fallback URLs
 * point to the exact backend instance holding the file.
 */
export function resolveRequestBaseUrl(request?: {
  protocol?: string;
  headers?: Record<string, string | string[] | undefined>;
  get?: (name: string) => string | undefined;
}): string | undefined {
  if (!request) return undefined;
  const forwardedHost = request.headers?.["x-forwarded-host"];
  const rawHost = Array.isArray(forwardedHost)
    ? forwardedHost[0]
    : forwardedHost || request.get?.("host") || (typeof request.headers?.host === "string" ? request.headers.host : "");
  const host = (rawHost || "").split(",")[0].trim();
  if (!host) return undefined;

  const forwardedProto = request.headers?.["x-forwarded-proto"];
  const rawProto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto || request.protocol || "https";
  const proto = rawProto.split(",")[0].trim() || "https";
  return `${proto}://${host}`;
}

export interface StoredImageResult {
  url: string;
  provider: "r2" | "local-cdn" | "direct-url";
  bytes: number;
}

interface DecodedImage {
  buffer: Buffer;
  ext: string;
  contentType: string;
  isSvg: boolean;
}

function parseBase64DataUrl(dataUrl: string): DecodedImage {
  const cleanDataUrl = dataUrl.trim();
  const commaIdx = cleanDataUrl.indexOf(",");
  if (commaIdx === -1) {
    throw new Error("Invalid base64 image data URL format");
  }

  const meta = cleanDataUrl.substring(0, commaIdx).toLowerCase();
  const base64Data = cleanDataUrl.substring(commaIdx + 1).replace(/\s/g, "");

  let ext = ".jpg";
  let contentType = "image/jpeg";
  let isSvg = false;

  if (meta.includes("png")) {
    ext = ".png";
    contentType = "image/png";
  } else if (meta.includes("webp")) {
    ext = ".webp";
    contentType = "image/webp";
  } else if (meta.includes("gif")) {
    ext = ".gif";
    contentType = "image/gif";
  } else if (meta.includes("svg")) {
    ext = ".svg";
    contentType = "image/svg+xml";
    isSvg = true;
  } else if (meta.includes("heic")) {
    ext = ".heic";
    contentType = "image/heic";
  } else if (meta.includes("avif")) {
    ext = ".avif";
    contentType = "image/avif";
  }

  const buffer = Buffer.from(base64Data, "base64");
  if (buffer.length === 0) {
    throw new Error("Empty image buffer");
  }

  return { buffer, ext, contentType, isSvg };
}

/**
 * Compress and resize raster images once using sharp (WebP, max 1400px) so R2/local
 * assets are fast and lightweight without needing paid on-the-fly CDN transforms.
 * Falls back to the original buffer if sharp cannot decode an exotic format.
 */
export async function optimizeImageBuffer(
  buffer: Buffer,
  fallbackExt = ".jpg",
  fallbackContentType = "image/jpeg",
): Promise<{ buffer: Buffer; ext: string; contentType: string }> {
  if (fallbackExt === ".svg") {
    return { buffer, ext: fallbackExt, contentType: fallbackContentType };
  }

  try {
    const { default: sharp } = await import("sharp");
    const optimized = await sharp(buffer, { failOn: "none" })
      .rotate()
      .resize({
        width: MAX_IMAGE_DIMENSION,
        height: MAX_IMAGE_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer();

    return {
      buffer: optimized,
      ext: ".webp",
      contentType: "image/webp",
    };
  } catch (err) {
    logger.warn("[Storage] sharp optimization failed, keeping original image bytes", {
      error: err instanceof Error ? err.message : String(err),
      fallbackContentType,
    });
    return {
      buffer,
      ext: fallbackExt,
      contentType: fallbackContentType,
    };
  }
}

function buildObjectFilename(subfolder: string, ext: string): string {
  const randomHash = crypto.randomBytes(6).toString("hex");
  const slugPrefix = subfolder.replace(/\//g, "-");
  return `${slugPrefix}-${Date.now()}-${randomHash}${ext}`;
}

function saveBufferLocally(
  buffer: Buffer,
  subfolder: string,
  ext: string,
  requestBaseUrl?: string,
): StoredImageResult {
  const safeSubfolder = sanitizeSubfolder(subfolder);
  const targetDir = path.join(UPLOADS_ROOT, safeSubfolder);
  ensureDir(targetDir);

  const filename = buildObjectFilename(safeSubfolder, ext);
  const targetFile = path.join(targetDir, filename);
  fs.writeFileSync(targetFile, buffer);

  const baseUrl = getPublicUploadsBaseUrl(requestBaseUrl);
  const publicUrl = `${baseUrl}/uploads/${safeSubfolder}/${filename}`;

  logger.info(`[Storage] Saved image locally: ${filename} (${buffer.length} bytes) -> ${publicUrl}`);

  return {
    url: publicUrl,
    provider: "local-cdn",
    bytes: buffer.length,
  };
}

/**
 * Save a data:image/...;base64 URL safely to local disk and return the public URL.
 */
export function saveBase64ImageLocally(dataUrl: string, subfolder = "proofs"): StoredImageResult {
  const decoded = parseBase64DataUrl(dataUrl);
  return saveBufferLocally(decoded.buffer, subfolder, decoded.ext);
}

/**
 * Process and store an uploaded image safely without interrupting live users:
 * 1. Remote http(s) URLs pass through directly.
 * 2. Compresses raster images once with sharp (WebP <= 1400px).
 * 3. Uploads to Cloudflare R2 when configured (0 egress fees, persistent across deploys).
 * 4. Falls back to sharp-compressed local disk (/uploads).
 */
export async function processAndStoreImage(
  filePayload: string,
  subfolder = "proofs",
  requestBaseUrl?: string,
): Promise<StoredImageResult> {
  if (filePayload.startsWith("https://") || filePayload.startsWith("http://")) {
    return {
      url: filePayload,
      provider: "direct-url",
      bytes: 0,
    };
  }

  const cleanSubfolder = sanitizeSubfolder(subfolder);
  const decoded = parseBase64DataUrl(filePayload);
  const processed = decoded.isSvg
    ? { buffer: decoded.buffer, ext: decoded.ext, contentType: decoded.contentType }
    : await optimizeImageBuffer(decoded.buffer, decoded.ext, decoded.contentType);

  // 1. Primary: Cloudflare R2 (when R2_* env vars are configured)
  if (isR2Configured()) {
    try {
      const filename = buildObjectFilename(cleanSubfolder, processed.ext);
      const key = `${cleanSubfolder}/${filename}`;
      const uploaded = await uploadBufferToR2({
        buffer: processed.buffer,
        key,
        contentType: processed.contentType,
      });
      logger.info(`[Storage] Uploaded image to Cloudflare R2: ${key} (${uploaded.bytes} bytes)`);
      return {
        url: uploaded.url,
        provider: "r2",
        bytes: uploaded.bytes,
      };
    } catch (err) {
      logger.warn("[Storage] Cloudflare R2 upload failed, falling back seamlessly to local storage", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // 2. Fallback: sharp-compressed local disk storage served via /uploads
  return saveBufferLocally(processed.buffer, cleanSubfolder, processed.ext, requestBaseUrl);
}

/**
 * Best-effort cleanup of a stored image from Cloudflare R2 or local /uploads disk.
 * Never throws so DB deletion succeeds even if the underlying object is already gone.
 */
export async function deleteStoredImage(imageUrl?: string | null): Promise<void> {
  if (!imageUrl || typeof imageUrl !== "string") return;
  const trimmed = imageUrl.trim();
  if (!trimmed || trimmed.startsWith("/images/")) return;

  // 1. Cloudflare R2 object cleanup
  if (isR2Configured() && env.r2PublicUrl && trimmed.startsWith(`${env.r2PublicUrl}/`)) {
    const key = trimmed.slice(env.r2PublicUrl.length + 1).split("?")[0];
    if (key) {
      try {
        await deleteObjectFromR2(key);
        logger.info(`[Storage] Deleted image from Cloudflare R2: ${key}`);
      } catch (err) {
        logger.warn("[Storage] Failed to delete image from Cloudflare R2", {
          key,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    return;
  }

  // 2. Local /uploads disk cleanup (with strict path traversal guard)
  const uploadsMarker = "/uploads/";
  const markerIdx = trimmed.indexOf(uploadsMarker);
  if (markerIdx !== -1) {
    const relativePart = trimmed
      .slice(markerIdx + uploadsMarker.length)
      .split("?")[0]
      .replace(/^\/+/, "");
    if (!relativePart || relativePart.includes("..")) return;

    const resolvedRoot = path.resolve(UPLOADS_ROOT);
    const resolvedTarget = path.resolve(UPLOADS_ROOT, relativePart);
    if (!resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)) return;

    try {
      if (fs.existsSync(resolvedTarget)) {
        fs.unlinkSync(resolvedTarget);
        logger.info(`[Storage] Deleted local image: ${resolvedTarget}`);
      }
    } catch (err) {
      logger.warn("[Storage] Failed to delete local image", {
        path: resolvedTarget,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
