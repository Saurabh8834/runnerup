import type { Request, Response } from "express";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import type { AuthenticatedRequest } from "../middleware/clerk-auth.js";
import { writeAdminAudit } from "../services/admin-audit.service.js";
import { ensureDefaultSiteContent } from "../services/content.service.js";
import { sendGalleryApprovedEmail } from "../services/email.service.js";
import {
  deleteStoredImage,
  processAndStoreImage,
  resolveRequestBaseUrl,
} from "../services/storage.service.js";
import { upsertUserFromClerk } from "../services/user.service.js";
import { ApiError } from "../utils/api-error.js";
import { memoryCache } from "../utils/cache.js";
import { logger } from "../utils/logger.js";
import { routeParam } from "../utils/params.js";
import { validateBody } from "../utils/validate.js";
import {
  publicGallerySubmissionSchema,
  reviewMediaSchema,
  siteMediaSchema,
  siteMediaUpdateSchema,
  siteTestimonialSchema,
  siteTestimonialUpdateSchema,
} from "../validators/content.validator.js";

const GALLERY_RATE_LIMIT_MAX = 5;
const GALLERY_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const galleryUploadBuckets = new Map<string, { count: number; resetAt: number }>();

function checkGalleryUploadRateLimit(key: string) {
  const now = Date.now();
  // Prune expired buckets opportunistically
  if (galleryUploadBuckets.size > 500) {
    for (const [k, v] of galleryUploadBuckets.entries()) {
      if (v.resetAt <= now) galleryUploadBuckets.delete(k);
    }
  }
  const existing = galleryUploadBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    galleryUploadBuckets.set(key, { count: 1, resetAt: now + GALLERY_RATE_LIMIT_WINDOW_MS });
    return;
  }
  if (existing.count >= GALLERY_RATE_LIMIT_MAX) {
    const minutesLeft = Math.max(1, Math.ceil((existing.resetAt - now) / 60_000));
    throw new ApiError(
      429,
      `Upload limit reached. Please wait about ${minutesLeft} min before submitting more photos.`,
    );
  }
  existing.count += 1;
}

function invalidateContentCaches() {
  memoryCache.clearPrefix("content:gallery:");
  memoryCache.delete("content:home");
}

function formatCurrentDateLabel(date = new Date()): string {
  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

async function resolveAuthenticatedUser(request: AuthenticatedRequest) {
  const clerkId = request.auth?.userId;
  if (!clerkId) {
    throw new ApiError(401, "Please sign in to manage your gallery photos.");
  }

  let user = await prisma.user.findUnique({
    where: { clerkId },
    select: { id: true, name: true, email: true },
  });

  if (!user && env.clerkEnabled) {
    try {
      const synced = await upsertUserFromClerk({ clerkId });
      user = { id: synced.id, name: synced.name, email: synced.email };
    } catch {
      // Fall through to error below
    }
  }

  if (!user) {
    throw new ApiError(401, "Could not resolve your runner profile. Please refresh and try again.");
  }

  return user;
}

/** Public: homepage moments + reviews (+ note that events use /api/events). */
export async function getHomeContent(_request: Request, response: Response) {
  const cached = memoryCache.get<any>("content:home");
  if (cached) {
    response.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    return response.json(cached);
  }

  await ensureDefaultSiteContent();

  const [moments, testimonials] = await Promise.all([
    prisma.siteMedia.findMany({
      where: { published: true, status: "APPROVED", showOnHomeMoments: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      take: 4,
    }),
    prisma.siteTestimonial.findMany({
      where: { published: true, showOnHome: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      take: 12,
    }),
  ]);

  const homeResult = {
    data: {
      moments: moments.map((m) => ({
        id: m.id,
        title: m.title,
        meta: m.meta ?? m.eventLabel ?? m.category,
        image: m.imageUrl,
        category: m.category,
        location: m.location,
        event: m.eventLabel,
        submittedBy: m.submittedBy,
        isVerifiedFinisher: m.isVerifiedFinisher,
      })),
      testimonials: testimonials.map((t) => ({
        id: t.id,
        name: t.name,
        role: t.role,
        city: t.city,
        quote: t.quote,
        rating: t.rating,
      })),
    },
  };

  memoryCache.set("content:home", homeResult, 180);
  response.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
  response.json(homeResult);
}

/** Public: gallery grid items (only approved & published). */
export async function getGalleryContent(request: Request, response: Response) {
  const category =
    typeof request.query.category === "string" ? request.query.category.trim() : "";
  const cacheKey = `content:gallery:${category || "all"}`;

  const cached = memoryCache.get<any>(cacheKey);
  if (cached) {
    response.setHeader("Cache-Control", "public, max-age=60, s-maxage=120, stale-while-revalidate=300");
    return response.json(cached);
  }

  await ensureDefaultSiteContent();

  const items = await prisma.siteMedia.findMany({
    where: {
      published: true,
      status: "APPROVED",
      showInGallery: true,
      ...(category && category !== "All" ? { category } : {}),
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  const galleryResult = {
    data: items.map((m) => ({
      id: m.id,
      title: m.title,
      event: m.eventLabel ?? "RunnerUp",
      location: m.location ?? "India",
      date: m.dateLabel ?? "",
      category: m.category,
      image: m.imageUrl,
      meta: m.meta,
      submittedBy: m.submittedBy,
      eventId: m.eventId,
      isVerifiedFinisher: m.isVerifiedFinisher,
    })),
  };

  memoryCache.set(cacheKey, galleryResult, 120);
  response.setHeader("Cache-Control", "public, max-age=60, s-maxage=120, stale-while-revalidate=300");
  response.json(galleryResult);
}

/** Authenticated runner: submit a photo for the gallery (pending moderation). */
export async function submitGalleryPhoto(request: AuthenticatedRequest, response: Response) {
  const user = await resolveAuthenticatedUser(request);
  checkGalleryUploadRateLimit(user.id);

  const payload = validateBody(publicGallerySubmissionSchema, request);

  let resolvedEventId: string | null = null;
  let resolvedEventLabel: string | null = payload.eventLabel?.trim() || null;
  let resolvedRegistrationId: string | null = null;
  let resolvedLocation: string | null = payload.location?.trim() || null;
  let isVerifiedFinisher = false;

  if (payload.registrationId) {
    const registration = await prisma.registration.findFirst({
      where: { id: payload.registrationId, userId: user.id },
      include: {
        event: { select: { id: true, title: true } },
        payment: { select: { status: true } },
      },
    });
    if (!registration) {
      throw new ApiError(404, "Selected registration was not found in your account.");
    }
    resolvedRegistrationId = registration.id;
    resolvedEventId = registration.event.id;
    if (!resolvedEventLabel) {
      resolvedEventLabel = registration.event.title;
    }
    if (!resolvedLocation && registration.shippingCity) {
      resolvedLocation = registration.shippingCity;
    }
    isVerifiedFinisher =
      registration.proofStatus === "APPROVED" ||
      registration.status === "CONFIRMED" ||
      registration.status === "COMPLETED" ||
      registration.payment?.status === "PAID";
  } else if (payload.eventId) {
    const event = await prisma.event.findUnique({
      where: { id: payload.eventId },
      select: { id: true, title: true },
    });
    if (event) {
      resolvedEventId = event.id;
      if (!resolvedEventLabel) {
        resolvedEventLabel = event.title;
      }
    }
  }

  const stored = await processAndStoreImage(
    payload.file,
    "gallery",
    resolveRequestBaseUrl(request),
  );

  const item = await prisma.siteMedia.create({
    data: {
      title: payload.title,
      imageUrl: stored.url,
      category: payload.category ?? "Community",
      eventLabel: resolvedEventLabel,
      dateLabel: formatCurrentDateLabel(),
      location: resolvedLocation,
      submittedBy: payload.name?.trim() || user.name || "RunnerUp Finisher",
      userId: user.id,
      eventId: resolvedEventId,
      registrationId: resolvedRegistrationId,
      isVerifiedFinisher,
      consentGranted: true,
      status: "PENDING",
      published: false,
      showInGallery: true,
      showOnHomeMoments: false,
    },
  });

  invalidateContentCaches();

  response.status(201).json({
    data: {
      id: item.id,
      title: item.title,
      imageUrl: item.imageUrl,
      category: item.category,
      eventLabel: item.eventLabel,
      location: item.location,
      status: item.status,
      isVerifiedFinisher: item.isVerifiedFinisher,
      createdAt: item.createdAt,
      message: "Thank you! Your photo has been submitted and is pending review.",
    },
  });
}

/** Authenticated runner: list own gallery submissions and moderation status. */
export async function getMyGallerySubmissions(
  request: AuthenticatedRequest,
  response: Response,
) {
  const user = await resolveAuthenticatedUser(request);

  const items = await prisma.siteMedia.findMany({
    where: { userId: user.id },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      imageUrl: true,
      category: true,
      eventLabel: true,
      dateLabel: true,
      location: true,
      status: true,
      reviewNote: true,
      isVerifiedFinisher: true,
      published: true,
      showOnHomeMoments: true,
      createdAt: true,
      registrationId: true,
      eventId: true,
    },
  });

  response.json({ data: items });
}

/** Authenticated runner: delete their own gallery submission. */
export async function deleteMyGallerySubmission(
  request: AuthenticatedRequest,
  response: Response,
) {
  const user = await resolveAuthenticatedUser(request);
  const id = routeParam(request, "id");

  const existing = await prisma.siteMedia.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Photo not found");
  }
  if (existing.userId !== user.id) {
    throw new ApiError(403, "You can only delete your own gallery photos.");
  }

  await prisma.siteMedia.delete({ where: { id } });
  await deleteStoredImage(existing.imageUrl);
  invalidateContentCaches();

  response.json({ data: { id, deleted: true } });
}

// ── Admin media ───────────────────────────────────────────────

export async function adminListMedia(_request: AuthenticatedRequest, response: Response) {
  await ensureDefaultSiteContent();
  const items = await prisma.siteMedia.findMany({
    include: {
      user: { select: { name: true, email: true } },
    },
    orderBy: [{ createdAt: "desc" }],
  });
  response.json({ data: items });
}

export async function adminCreateMedia(request: AuthenticatedRequest, response: Response) {
  const payload = validateBody(siteMediaSchema, request);
  const isPublished = payload.published ?? true;
  const item = await prisma.siteMedia.create({
    data: {
      title: payload.title,
      imageUrl: payload.imageUrl,
      category: payload.category ?? "Community",
      location: payload.location ?? null,
      eventLabel: payload.eventLabel ?? null,
      dateLabel: payload.dateLabel ?? null,
      meta: payload.meta ?? null,
      sortOrder: payload.sortOrder ?? 0,
      status: payload.status ?? (isPublished ? "APPROVED" : "PENDING"),
      reviewNote: payload.reviewNote ?? null,
      eventId: payload.eventId ?? null,
      isVerifiedFinisher: payload.isVerifiedFinisher ?? false,
      published: isPublished,
      showInGallery: payload.showInGallery ?? true,
      showOnHomeMoments: payload.showOnHomeMoments ?? false,
    },
  });

  invalidateContentCaches();

  await writeAdminAudit(request, {
    action: "content.media.create",
    entityType: "SiteMedia",
    entityId: item.id,
    summary: `Created media “${item.title}”`,
  });

  response.status(201).json({ data: item });
}

export async function adminUpdateMedia(request: AuthenticatedRequest, response: Response) {
  const id = routeParam(request, "id");
  const payload = validateBody(siteMediaUpdateSchema, request);
  const existing = await prisma.siteMedia.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Media not found");
  }

  const nextPublished = payload.published ?? existing.published;
  const nextStatus =
    payload.status ??
    (payload.published === true && existing.status === "PENDING" ? "APPROVED" : existing.status);

  const item = await prisma.siteMedia.update({
    where: { id },
    data: {
      ...payload,
      published: nextPublished,
      status: nextStatus,
      location: payload.location === undefined ? undefined : payload.location,
      eventLabel: payload.eventLabel === undefined ? undefined : payload.eventLabel,
      dateLabel: payload.dateLabel === undefined ? undefined : payload.dateLabel,
      meta: payload.meta === undefined ? undefined : payload.meta,
      reviewNote: payload.reviewNote === undefined ? undefined : payload.reviewNote,
    },
  });

  invalidateContentCaches();

  await writeAdminAudit(request, {
    action: "content.media.update",
    entityType: "SiteMedia",
    entityId: id,
    summary: `Updated media “${item.title}”`,
  });

  response.json({ data: item });
}

export async function adminDeleteMedia(request: AuthenticatedRequest, response: Response) {
  const id = routeParam(request, "id");
  const existing = await prisma.siteMedia.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Media not found");
  }
  await prisma.siteMedia.delete({ where: { id } });
  await deleteStoredImage(existing.imageUrl);
  invalidateContentCaches();

  await writeAdminAudit(request, {
    action: "content.media.delete",
    entityType: "SiteMedia",
    entityId: id,
    summary: `Deleted media “${existing.title}”`,
  });
  response.json({ data: { id, deleted: true } });
}

/** Admin: approve or reject a gallery photo submission. */
export async function adminReviewMediaSubmission(
  request: AuthenticatedRequest,
  response: Response,
) {
  const id = routeParam(request, "id");
  const payload = validateBody(reviewMediaSchema, request);

  const existing = await prisma.siteMedia.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, email: true } },
    },
  });
  if (!existing) {
    throw new ApiError(404, "Media not found");
  }

  const wasApproved = existing.status === "APPROVED" && existing.published;

  const item = await prisma.siteMedia.update({
    where: { id },
    data: {
      status: payload.approved ? "APPROVED" : "REJECTED",
      published: payload.approved,
      reviewNote: payload.approved ? null : (payload.note?.trim() || null),
      ...(payload.category ? { category: payload.category } : {}),
      ...(payload.eventLabel !== undefined ? { eventLabel: payload.eventLabel } : {}),
      ...(payload.showOnHomeMoments !== undefined
        ? { showOnHomeMoments: payload.showOnHomeMoments }
        : {}),
    },
    include: {
      user: { select: { name: true, email: true } },
    },
  });

  invalidateContentCaches();

  // Notify runner by email (non-blocking) when newly approved
  if (payload.approved && !wasApproved && existing.user?.email) {
    void sendGalleryApprovedEmail({
      to: existing.user.email,
      runnerName: existing.submittedBy || existing.user.name || "Runner",
      title: item.title,
      eventLabel: item.eventLabel,
    }).catch((err) => {
      logger.warn("[Gallery] Failed to dispatch approval email", {
        mediaId: item.id,
        error: err instanceof Error ? err.message : String(err),
      });
    });
  }

  await writeAdminAudit(request, {
    action: payload.approved ? "content.media.approve" : "content.media.reject",
    entityType: "SiteMedia",
    entityId: id,
    summary: payload.approved
      ? `Approved gallery submission "${item.title}"`
      : `Rejected gallery submission "${item.title}"${payload.note ? ": " + payload.note : ""}`,
  });

  response.json({
    data: item,
    meta: {
      message: payload.approved
        ? "Photo approved and now visible in the gallery."
        : "Photo rejected and will not appear in the gallery.",
    },
  });
}

// ── Admin testimonials ────────────────────────────────────────

export async function adminListTestimonials(
  _request: AuthenticatedRequest,
  response: Response,
) {
  await ensureDefaultSiteContent();
  const items = await prisma.siteTestimonial.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  response.json({ data: items });
}

export async function adminCreateTestimonial(
  request: AuthenticatedRequest,
  response: Response,
) {
  const payload = validateBody(siteTestimonialSchema, request);
  const item = await prisma.siteTestimonial.create({
    data: {
      name: payload.name,
      role: payload.role,
      city: payload.city ?? null,
      quote: payload.quote,
      rating: payload.rating ?? 5,
      sortOrder: payload.sortOrder ?? 0,
      published: payload.published ?? true,
      showOnHome: payload.showOnHome ?? true,
    },
  });

  invalidateContentCaches();

  await writeAdminAudit(request, {
    action: "content.testimonial.create",
    entityType: "SiteTestimonial",
    entityId: item.id,
    summary: `Created testimonial from ${item.name}`,
  });

  response.status(201).json({ data: item });
}

export async function adminUpdateTestimonial(
  request: AuthenticatedRequest,
  response: Response,
) {
  const id = routeParam(request, "id");
  const payload = validateBody(siteTestimonialUpdateSchema, request);
  const existing = await prisma.siteTestimonial.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Testimonial not found");
  }

  const item = await prisma.siteTestimonial.update({
    where: { id },
    data: {
      ...payload,
      city: payload.city === undefined ? undefined : payload.city,
    },
  });

  invalidateContentCaches();

  await writeAdminAudit(request, {
    action: "content.testimonial.update",
    entityType: "SiteTestimonial",
    entityId: id,
    summary: `Updated testimonial ${item.name}`,
  });

  response.json({ data: item });
}

export async function adminDeleteTestimonial(
  request: AuthenticatedRequest,
  response: Response,
) {
  const id = routeParam(request, "id");
  const existing = await prisma.siteTestimonial.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Testimonial not found");
  }
  await prisma.siteTestimonial.delete({ where: { id } });
  invalidateContentCaches();

  await writeAdminAudit(request, {
    action: "content.testimonial.delete",
    entityType: "SiteTestimonial",
    entityId: id,
    summary: `Deleted testimonial ${existing.name}`,
  });
  response.json({ data: { id, deleted: true } });
}
