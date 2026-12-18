import { z } from "zod";

export const GALLERY_CATEGORIES = [
  "Trail Run",
  "Marathon",
  "Training",
  "Community",
  "Nature",
  "Awards",
] as const;

export const galleryCategorySchema = z.enum(GALLERY_CATEGORIES);

export const mediaStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);

const base64ImageDataUrlRegex = /^data:image\/(jpeg|jpg|png|webp|avif|heic|heif);base64,[A-Za-z0-9+/=\s]+$/i;

export const siteMediaSchema = z.object({
  title: z.string().trim().min(2).max(120),
  imageUrl: z.string().trim().min(1).max(2000),
  category: z.string().trim().min(2).max(40).optional(),
  location: z.string().trim().max(80).optional().nullable(),
  eventLabel: z.string().trim().max(120).optional().nullable(),
  dateLabel: z.string().trim().max(40).optional().nullable(),
  meta: z.string().trim().max(80).optional().nullable(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  published: z.boolean().optional(),
  showInGallery: z.boolean().optional(),
  showOnHomeMoments: z.boolean().optional(),
  status: mediaStatusSchema.optional(),
  reviewNote: z.string().trim().max(500).optional().nullable(),
  eventId: z.string().trim().max(80).optional().nullable(),
  isVerifiedFinisher: z.boolean().optional(),
});

export const siteMediaUpdateSchema = siteMediaSchema.partial();

export const siteTestimonialSchema = z.object({
  name: z.string().trim().min(2).max(80),
  role: z.string().trim().min(2).max(80),
  city: z.string().trim().max(60).optional().nullable(),
  quote: z.string().trim().min(8).max(600),
  rating: z.number().int().min(1).max(5).optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  published: z.boolean().optional(),
  showOnHome: z.boolean().optional(),
});

export const siteTestimonialUpdateSchema = siteTestimonialSchema.partial();

export const publicGallerySubmissionSchema = z.object({
  file: z
    .string()
    .min(50, "Image data is required")
    .max(14_000_000, "Image is too large (max 10 MB)")
    .regex(
      base64ImageDataUrlRegex,
      "Only valid JPEG, PNG, WebP, AVIF, or HEIC image uploads are allowed",
    ),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80).optional(),
  title: z.string().trim().min(2, "Title is required").max(120),
  category: galleryCategorySchema.optional().default("Community"),
  eventLabel: z.string().trim().max(120).optional().nullable(),
  eventId: z.string().trim().max(80).optional().nullable(),
  registrationId: z.string().trim().max(80).optional().nullable(),
  location: z.string().trim().max(80).optional().nullable(),
  consentGranted: z.literal(true, {
    message: "Please confirm permission to display this photo in the public gallery",
  }),
});

export const reviewMediaSchema = z.object({
  approved: z.boolean(),
  note: z.string().trim().max(500).optional().nullable(),
  category: galleryCategorySchema.optional(),
  eventLabel: z.string().trim().max(120).optional().nullable(),
  showOnHomeMoments: z.boolean().optional(),
});
