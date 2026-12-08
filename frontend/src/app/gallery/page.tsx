import type { Metadata } from "next";
import { PageShell } from "../components/app-shell";
import { GalleryClient } from "./gallery-client";
import { fetchGalleryContent } from "../../lib/events-api";
import type { GalleryItem } from "../data/gallery";

export const revalidate = 300;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://runnerup.in";

export const metadata: Metadata = {
  title: "Finisher Gallery & Race Moments | RunnerUp India",
  description:
    "Explore verified finisher moments, medal showcases, and community runner stories from RunnerUp virtual marathons and 5K/10K challenges across India.",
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
    title: "Finisher Gallery & Race Moments | RunnerUp India",
    description:
      "View race photos, finisher moments, and achievements from RunnerUp virtual events.",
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
    title: "Finisher Gallery | RunnerUp India",
    description: "Explore runner moments and finisher medals across India.",
    images: [`${SITE_URL}/og-image.png`],
  },
  alternates: {
    canonical: `${SITE_URL}/gallery`,
  },
};

export default async function GalleryPage() {
  const rows = await fetchGalleryContent().catch(() => null);
  const initialItems: GalleryItem[] | undefined =
    rows && rows.length > 0
      ? rows.map((row) => ({
          id: row.id,
          title: row.title,
          event: row.event,
          location: row.location,
          date: row.date,
          category: (row.category as GalleryItem["category"]) || "Community",
          image: row.image,
        }))
      : undefined;

  return (
    <PageShell>
      <div className="relative min-w-0 bg-[#fbf6ee]">
        <GalleryClient initialItems={initialItems} />
      </div>
    </PageShell>
  );
}

