import { authHeaders, readApiError, resilientFetch } from "./api";

export const GALLERY_UPLOAD_CATEGORIES = [
  "Awards",
  "Marathon",
  "Trail Run",
  "Training",
  "Community",
  "Nature",
] as const;

export type GalleryUploadCategory = (typeof GALLERY_UPLOAD_CATEGORIES)[number];

export type MediaStatus = "PENDING" | "APPROVED" | "REJECTED";

export type MyGallerySubmission = {
  id: string;
  title: string;
  imageUrl: string;
  category: string;
  eventLabel: string | null;
  dateLabel: string | null;
  location: string | null;
  status: MediaStatus;
  reviewNote: string | null;
  isVerifiedFinisher: boolean;
  published: boolean;
  showOnHomeMoments: boolean;
  createdAt: string;
  registrationId: string | null;
  eventId: string | null;
};

export type RunnerRegistrationOption = {
  id: string;
  bibNumber: string;
  distance: string;
  eventTitle: string;
  city?: string | null;
  verified: boolean;
};

export type SubmitGalleryPayload = {
  file: string;
  name?: string;
  title: string;
  category: GalleryUploadCategory;
  eventLabel?: string | null;
  eventId?: string | null;
  registrationId?: string | null;
  location?: string | null;
  consentGranted: true;
};

const MAX_RAW_FILE_BYTES = 20 * 1024 * 1024; // 20 MB raw phone photo allowed before compression
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.82;

function renderScaledDataUrl(
  source: CanvasImageSource,
  width: number,
  height: number,
): { dataUrl: string; approxBytes: number } {
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height, 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  // Clean dark-safe white backdrop for transparent PNGs
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

  // Prefer WebP when supported, fall back to JPEG
  let dataUrl = canvas.toDataURL("image/webp", JPEG_QUALITY);
  if (!dataUrl.startsWith("data:image/webp")) {
    dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  }
  const base64Part = dataUrl.split(",")[1] ?? "";
  const approxBytes = Math.round((base64Part.length * 3) / 4);
  return { dataUrl, approxBytes };
}

/**
 * Validate and compress a runner photo client-side (max 1600px WebP/JPEG)
 * so large mobile camera photos upload quickly and reliably.
 */
export async function compressGalleryImage(
  file: File,
): Promise<{ dataUrl: string; approxBytes: number }> {
  const isImageMime = file.type ? file.type.startsWith("image/") : false;
  const isImageExt = /\.(jpe?g|png|webp|avif|heic|heif)$/i.test(file.name);
  if (!isImageMime && !isImageExt) {
    throw new Error("Please select a valid photo (JPEG, PNG, WebP, AVIF, or HEIC).");
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error("Photo is too large (max 20 MB). Please choose a smaller image.");
  }

  // 1. Fast hardware-accelerated path
  try {
    if (typeof createImageBitmap === "function") {
      const bitmap = await createImageBitmap(file);
      try {
        return renderScaledDataUrl(bitmap, bitmap.width, bitmap.height);
      } finally {
        bitmap.close();
      }
    }
  } catch {
    // Fall through to HTMLImageElement
  }

  // 2. HTMLImageElement path
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      return await new Promise<{ dataUrl: string; approxBytes: number }>((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => {
          try {
            resolve(
              renderScaledDataUrl(
                img,
                img.naturalWidth || img.width,
                img.naturalHeight || img.height,
              ),
            );
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = () => reject(new Error("Could not decode image."));
        img.src = objectUrl;
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Fall through to raw FileReader only if <= 8 MB
  }

  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Could not compress this photo format. Please upload a JPEG, PNG, or WebP under 8 MB.");
  }

  return new Promise<{ dataUrl: string; approxBytes: number }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (!dataUrl.startsWith("data:image/")) {
        reject(new Error("Unsupported image format. Please choose a JPEG, PNG, or WebP photo."));
        return;
      }
      resolve({ dataUrl, approxBytes: file.size });
    };
    reader.onerror = () => reject(new Error("Failed to read photo file."));
    reader.readAsDataURL(file);
  });
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function submitGalleryPhotoApi(
  token: string,
  payload: SubmitGalleryPayload,
): Promise<{ data: MyGallerySubmission & { message?: string } }> {
  const res = await resilientFetch("/api/content/gallery/submit", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
    timeoutMs: 25000,
  });
  if (!res.ok) {
    throw new Error(await readApiError(res, "Failed to submit gallery photo."));
  }
  return res.json();
}

export async function fetchMyGallerySubmissions(
  token: string,
): Promise<MyGallerySubmission[]> {
  const res = await resilientFetch("/api/content/gallery/mine", {
    headers: authHeaders(token),
    timeoutMs: 12000,
  });
  if (!res.ok) {
    throw new Error(await readApiError(res, "Failed to load your gallery photos."));
  }
  const json = (await res.json()) as { data?: MyGallerySubmission[] };
  return json.data ?? [];
}

export async function deleteMyGalleryPhoto(
  token: string,
  id: string,
): Promise<void> {
  const res = await resilientFetch(`/api/content/gallery/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(token),
    timeoutMs: 12000,
  });
  if (!res.ok) {
    throw new Error(await readApiError(res, "Failed to delete gallery photo."));
  }
}

export async function fetchRunnerRegistrationOptions(
  token: string,
): Promise<RunnerRegistrationOption[]> {
  const res = await resilientFetch("/api/users/me", {
    headers: authHeaders(token),
    timeoutMs: 10000,
  });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    data?: {
      registrations?: Array<{
        id: string;
        bibNumber: string;
        distance: string;
        status: string;
        proofStatus: string;
        shippingCity?: string | null;
        payment?: { status: string } | null;
        event: { title: string };
      }>;
    };
  };
  const regs = json.data?.registrations ?? [];
  return regs.map((r) => ({
    id: r.id,
    bibNumber: r.bibNumber,
    distance: r.distance,
    eventTitle: r.event.title,
    city: r.shippingCity ?? null,
    verified:
      r.proofStatus === "APPROVED" ||
      r.status === "CONFIRMED" ||
      r.status === "COMPLETED" ||
      r.payment?.status === "PAID",
  }));
}
