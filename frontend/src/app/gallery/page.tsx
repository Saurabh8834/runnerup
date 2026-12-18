import type { Metadata } from "next";
import { PageShell } from "../components/app-shell";
import { GalleryClient } from "./gallery-client";
import { fetchGalleryContent } from "../../lib/events-api";
import { galleryItems as curatedGalleryItems, type GalleryItem } from "../data/gallery";

export const revalidate = 60;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://runnerup.in";

export const metadata: Metadata = {
  title: "Runners Hub — Finisher Gallery & Race Moments | RunnerUp India",
  description:
    "Explore real finisher photos, medal selfies, and running moments from the RunnerUp community across India. Share your own running or medal photo on Runners Hub.",
  keywords: [
    "running gallery",
    "race photos",
    "virtual run photos",
    "marathon gallery india",
    "running moments",
    "finisher photos",
    "finisher medals showcase",
  ],
  openGraph: {
    title: "Runners Hub — Finisher Gallery & Race Moments | RunnerUp India",
    description:
      "Real running photos, medal selfies, and finisher moments from RunnerUp athletes across India.",
    url: `${SITE_URL}/gallery`,
    type: "website",
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "RunnerUp Finisher Moments & Medals",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Runners Hub | RunnerUp India",
    description: "Explore real runner photos and finisher medals across India.",
    images: [`${SITE_URL}/og-image.png`],
  },
  alternates: {
    canonical: `${SITE_URL}/gallery`,
  },
};

export default async function GalleryPage() {
  const rows = await fetchGalleryContent().catch(() => null);
  // Keep only real (non-placeholder SVG) photos from backend and merge with curated real runner photos
  const apiRealItems: GalleryItem[] =
    rows && rows.length > 0
      ? rows
          .filter((row) => row.image && !row.image.toLowerCase().endsWith(".svg"))
          .map((row) => ({
            id: row.id,
            title: row.title,
            event: row.event,
            location: row.location,
            date: row.date,
            category: (row.category as GalleryItem["category"]) || "Community",
            image: row.image,
            submittedBy: row.submittedBy ?? null,
            isVerifiedFinisher: Boolean(row.isVerifiedFinisher),
          }))
      : [];

  const seenImages = new Set(apiRealItems.map((i) => i.image));
  const initialItems: GalleryItem[] = [
    ...apiRealItems,
    ...curatedGalleryItems.filter((item) => !seenImages.has(item.image)),
  ];

  return (
    <PageShell>
      <div className="relative min-w-0 bg-[#fbf6ee]">
        <GalleryClient initialItems={initialItems} />
      </div>
    </PageShell>
  );
}

