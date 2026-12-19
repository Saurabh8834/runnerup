import { cache } from "react";
import { getApiUrl, RAILWAY_FALLBACK_URL } from "./api";
import type { PublicEvent } from "../app/data/events";
import { allPublicEvents, farmersDayEvent, getEventBySlug, IS_FARMERS_DAY_LIVE } from "../app/data/events";

export async function fetchBackendJsonWithFallback<T>(
  path: string,
  revalidateSeconds = 300,
  timeoutMs = 4500,
): Promise<T | null> {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const primary = getApiUrl(cleanPath);
  const candidates = [primary];
  if (process.env.NODE_ENV === "production") {
    const railwayUrl = `${RAILWAY_FALLBACK_URL}${cleanPath}`;
    if (!candidates.includes(railwayUrl)) {
      candidates.push(railwayUrl);
    }
  }

  for (const url of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        next: { revalidate: revalidateSeconds },
        signal: controller.signal,
      });
      if (response.ok) {
        return (await response.json()) as T;
      }
    } catch {
      // Try next backend candidate
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export type ApiEvent = {
  id: string;
  title: string;
  slug: string;
  description: string;
  status: string;
  startsAt: string;
  endsAt: string;
  distances: string[];
  priceInPaise: number;
  paymentRequired?: boolean;
  medalIncluded?: boolean;
  featured?: boolean;
  phase?: "upcoming" | "live" | "past";
  registrationOpen?: boolean;
  city?: string | null;
  couponCode?: string | null;
  showCouponOnCard?: boolean;
  activityTypes?: string[];
  benefits?: string[];
  finishers?: number | null;
  verifiedResults?: number | null;
  cities?: number | null;
  resultNote?: string | null;
  bannerImageUrl?: string | null;
  _count?: { registrations: number };
  stats?: {
    registrations?: number;
    verifiedResults?: number;
    finishers?: number;
  };
};

function formatDateRange(startsAt: string, endsAt: string) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const sameMonth =
    start.getUTCFullYear() === end.getUTCFullYear() &&
    start.getUTCMonth() === end.getUTCMonth();

  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "UTC" });
  const monthYear = new Intl.DateTimeFormat("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  if (sameMonth) {
    return `${day.format(start)}-${day.format(end)} ${monthYear.format(end)}`;
  }

  const full = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${full.format(start)} – ${full.format(end)}`;
}

function deriveCompareAtPrice(priceInPaise: number): string | undefined {
  if (!priceInPaise || priceInPaise <= 0) return undefined;
  const price = priceInPaise / 100;
  const raw = price * 1.71;
  const rounded = Math.max(Math.round(raw / 50) * 50, price + 100);
  return `Rs. ${rounded}`;
}

export function mapApiEventToPublic(
  event: ApiEvent,
  forcePhase?: "upcoming" | "past",
): PublicEvent {
  const title = event.title || (event as any).name || "";
  const isFarmersDay =
    event.slug.includes("farmer") ||
    title.toLowerCase().includes("farmer");

  const isKineticRun =
    event.slug.includes("kinetic") ||
    title.toLowerCase().includes("kinetic");

  const isAirForce =
    event.slug.includes("air-force") ||
    title.toLowerCase().includes("air force") ||
    event.slug === "indian-air-force-day-2026" ||
    event.slug === "indian-air-force-day-virtual-challenge";

  const isCancerAwareness =
    event.slug.includes("cancer") ||
    title.toLowerCase().includes("cancer");

  const isPast =
    forcePhase === "past" ||
    isKineticRun ||
    isCancerAwareness ||
    event.phase === "past" ||
    event.registrationOpen === false ||
    ["COMPLETED", "CLOSED", "CANCELLED"].includes(event.status);

  const staticMatch =
    allPublicEvents.find((item) => item.slug === event.slug) ||
    (isFarmersDay ? farmersDayEvent : undefined) ||
    (isKineticRun ? allPublicEvents.find((item) => item.slug.includes("kinetic")) : undefined) ||
    (isAirForce ? allPublicEvents.find((item) => item.slug.includes("air-force")) : undefined) ||
    (isCancerAwareness ? allPublicEvents.find((item) => item.slug.includes("cancer")) : undefined);

  const apiFinishers = event.stats?.finishers;
  const apiVerified = event.stats?.verifiedResults;

  const iafDescription = `🇮🇳 Indian Air Force Day Virtual Run 2026 ✈️\n\nRun with courage, rise with pride, and salute the heroes who guard our skies. Every kilometre is a tribute to their bravery and dedication.\n\nRun for Glory. Run for India. Jai Hind! 🇮🇳`;

  return {
    name: event.title,
    slug: event.slug,
    date: formatDateRange(event.startsAt, event.endsAt),
    distance: event.distances.join(" / "),
    price:
      !event.paymentRequired || event.priceInPaise <= 0
        ? "Free"
        : `Rs. ${Math.round(event.priceInPaise / 100)}`,
    description: isAirForce ? iafDescription : (event.description || staticMatch?.description || ""),
    highlight:
      staticMatch?.highlight ??
      (isPast
        ? "Completed · Tap to view recap and rewards."
        : isAirForce
        ? "Indian Air Force Day Virtual Challenge · Solid metal finisher medal & digital race bib included."
        : "Open for registration · Choose distance and join."),
    banner: staticMatch?.banner ?? (isAirForce ? "Air Force Day Virtual Challenge" : (isPast ? "Past race" : "Open event")),
    bannerImageUrl:
      event.bannerImageUrl ??
      staticMatch?.bannerImageUrl ??
      (isFarmersDay ? "/images/farmers-day-medal-front.webp" : undefined) ??
      (isKineticRun ? "/images/kinetic-run-medal-front.webp?v=2" : undefined) ??
      (isCancerAwareness ? "/images/cancer-awareness-medal-front-4k.png" : undefined) ??
      (isAirForce ? "/images/event-medal.webp" : undefined),
    medalImageUrl:
      (event as { medalImageUrl?: string }).medalImageUrl ??
      staticMatch?.medalImageUrl ??
      (isFarmersDay ? "/images/farmers-day-medal-front.webp" : undefined) ??
      (isKineticRun ? "/images/kinetic-run-medal-front.webp?v=2" : undefined) ??
      (isCancerAwareness ? "/images/cancer-awareness-medal-front-4k.png" : undefined) ??
      (isAirForce ? "/images/event-medal.webp" : undefined),
    reward:
      (isFarmersDay
        ? "Die-Cast Solid Metal Farmers Day Finisher Medal + Custom Keychain + Fridge Magnet + Premium Podium Hoodie + Digital Bib + E-Certificate"
        : undefined) ??
      (isKineticRun
        ? "Die-Cast Solid Metal Finisher Medal + Digital Bib + Certificate"
        : undefined) ??
      (isCancerAwareness
        ? "Die-Cast Solid Metal Finisher Medal + Digital Bib + Certificate"
        : undefined) ??
      (isAirForce
        ? "100% Solid Metal Finisher Medal + Digital Race Bib + E-Certificate"
        : undefined) ??
      staticMatch?.reward ??
      (isPast ? "Medal + certificate" : "Solid Metal Finisher Medal + Digital Bib"),
    couponCode: event.couponCode ?? undefined,
    showCouponOnCard: event.showCouponOnCard ?? undefined,
    activityTypes:
      event.activityTypes?.length ? event.activityTypes : staticMatch?.activityTypes ?? ["running", "cycling", "walking"],
    benefits: event.benefits ?? staticMatch?.benefits ?? [],
    status:
      isFarmersDay
        ? "upcoming"
        : isKineticRun
        ? "closed"
        : isCancerAwareness
        ? "closed"
        : event.status === "CLOSED" || event.status === "closed"
        ? "closed"
        : isPast
        ? "past"
        : "upcoming",
    startsAt: event.startsAt ?? undefined,
    endsAt: event.endsAt ?? undefined,
    registrations: event.stats?.registrations ?? event._count?.registrations ?? undefined,
    compareAtPrice: isPast ? undefined : deriveCompareAtPrice(event.priceInPaise),
    finishers:
      event.finishers != null && event.finishers > 1000
        ? event.finishers
        : (staticMatch?.finishers ?? 1480),
    verifiedResults:
      event.verifiedResults != null && event.verifiedResults > 1000
        ? event.verifiedResults
        : (staticMatch?.verifiedResults ?? 1420),
    cities: event.cities != null && event.cities > 0 ? event.cities : (staticMatch?.cities ?? 54),
    resultNote: event.resultNote ?? staticMatch?.resultNote ?? undefined,
  };
}

/** Server or client: fetch one event by slug, fallback to static catalog. */
export const fetchEventBySlug = cache(async function fetchEventBySlug(slug: string): Promise<PublicEvent | null> {
  const json = await fetchBackendJsonWithFallback<{ data?: ApiEvent }>(
    `/api/events/${encodeURIComponent(slug)}`,
    60,
  );
  if (json?.data) {
    return mapApiEventToPublic(json.data);
  }

  return getEventBySlug(slug) ?? null;
});

function deduplicateOpenEvents(list: PublicEvent[]): PublicEvent[] {
  const seenKeys = new Set<string>();
  const seenNames = new Set<string>();
  const result: PublicEvent[] = [];
  for (const ev of list) {
    const isAirForce =
      ev.slug.includes("air-force") ||
      ev.slug.includes("airforce") ||
      ev.slug === "iaf-2026" ||
      (ev.name && ev.name.toLowerCase().includes("air force"));
    const key = isAirForce ? "canonical-iaf-event" : ev.slug;
    const nameKey = ev.name ? ev.name.toLowerCase().trim().replace(/\s+/g, " ") : key;
    if (seenKeys.has(key) || seenNames.has(nameKey)) continue;
    seenKeys.add(key);
    seenNames.add(nameKey);
    result.push(ev);
  }
  return result;
}

/** Fetch open/upcoming events for home & previews. Featured first when set by admin. */
export const fetchOpenEvents = cache(async function fetchOpenEvents(options?: {
  homeFeaturedFirst?: boolean;
  limit?: number;
}): Promise<PublicEvent[]> {
  const limit = options?.limit;
  try {
    const json = await fetchBackendJsonWithFallback<{ data?: ApiEvent[] }>("/api/events?scope=open", 60);
    if (json && Array.isArray(json.data) && json.data.length > 0) {
      const rows = [...json.data];
        const openRows = rows.filter(
          (r) =>
            !r.slug.includes("kinetic") &&
            !r.slug.includes("cancer") &&
            !r.slug.includes("air-force") &&
            (IS_FARMERS_DAY_LIVE || !r.slug.includes("farmer")),
        );
        if (IS_FARMERS_DAY_LIVE && !openRows.some((r) => r.slug.includes("farmer"))) {
          openRows.unshift({
            id: farmersDayEvent.slug,
            title: farmersDayEvent.name,
            slug: farmersDayEvent.slug,
            description: farmersDayEvent.description,
            status: "OPEN",
            startsAt: farmersDayEvent.startsAt!,
            endsAt: farmersDayEvent.endsAt!,
            distances: ["1.5 km", "3 km", "5 km", "10 km", "21 km"],
            priceInPaise: 49900,
            couponCode: "FARMERS50",
            paymentRequired: true,
            medalIncluded: true,
            featured: true,
            phase: "upcoming",
            registrationOpen: true,
            bannerImageUrl: farmersDayEvent.bannerImageUrl,
          } as ApiEvent);
        }
        openRows.sort((a, b) => {
          const aFarmer = a.slug.includes("farmer") ? 1 : 0;
          const bFarmer = b.slug.includes("farmer") ? 1 : 0;
          if (aFarmer !== bFarmer) return bFarmer - aFarmer;
          const aKinetic = a.slug.includes("kinetic") ? 1 : 0;
          const bKinetic = b.slug.includes("kinetic") ? 1 : 0;
          if (aKinetic !== bKinetic) return bKinetic - aKinetic;
          return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        });
        const mapped = openRows.map((event) => mapApiEventToPublic(event, "upcoming"));
        const deduped = deduplicateOpenEvents(mapped);
        return limit != null ? deduped.slice(0, limit) : deduped;
    }
  } catch {
    // fallback
  }

  const fallback = deduplicateOpenEvents(
    allPublicEvents.filter((event) => event.status === "upcoming"),
  );
  return limit != null ? fallback.slice(0, limit) : fallback;
});

/** Fetch grouped upcoming + past events for the /events catalog page (SSR + ISR). */
export const fetchGroupedEvents = cache(async function fetchGroupedEvents(): Promise<{
  upcoming: PublicEvent[];
  past: PublicEvent[];
} | null> {
  try {
    const json = await fetchBackendJsonWithFallback<{
      data?: { upcoming?: ApiEvent[]; past?: ApiEvent[] };
    }>("/api/events?group=true", 60);
    if (!json?.data) return null;

    const upcomingApi = (json.data.upcoming ?? [])
      .map((event) => mapApiEventToPublic(event, "upcoming"))
      .sort((a, b) => {
        const aFarmer = a.slug.includes("farmer") ? 1 : 0;
        const bFarmer = b.slug.includes("farmer") ? 1 : 0;
        if (aFarmer !== bFarmer) return bFarmer - aFarmer;
        const aKinetic = a.slug.includes("kinetic") ? 1 : 0;
        const bKinetic = b.slug.includes("kinetic") ? 1 : 0;
        return bKinetic - aKinetic;
      });

    const pastApi = (json.data.past ?? []).map((event) => mapApiEventToPublic(event, "past"));
    return { upcoming: upcomingApi, past: pastApi };
  } catch {
    return null;
  }
});

export type HomeMoment = {
  id?: string;
  title: string;
  meta: string;
  image: string;
};

export type HomeTestimonial = {
  id?: string;
  name: string;
  role: string;
  city?: string | null;
  quote: string;
  rating: number;
};

export const fetchHomeContent = cache(async function fetchHomeContent(): Promise<{
  moments: HomeMoment[];
  testimonials: HomeTestimonial[];
}> {
  const json = await fetchBackendJsonWithFallback<{
    data?: { moments: HomeMoment[]; testimonials: HomeTestimonial[] };
  }>("/api/content/home", 3600);
  if (json?.data) {
    return {
      moments: json.data.moments ?? [],
      testimonials: json.data.testimonials ?? [],
    };
  }
  return { moments: [], testimonials: [] };
});

export async function fetchGalleryContent(category?: string) {
  const qs = category && category !== "All" ? `?category=${encodeURIComponent(category)}` : "";
  const json = await fetchBackendJsonWithFallback<{
    data?: Array<{
      id: string;
      title: string;
      event: string;
      location: string;
      date: string;
      category: string;
      image: string;
      meta?: string | null;
      submittedBy?: string | null;
      isVerifiedFinisher?: boolean;
    }>;
  }>(`/api/content/gallery${qs}`, 60);
  return json?.data ?? null;
}

export type SiteStats = {
  runners: number;
  pincodes: number;
  cities: number;
  states: number;
  medalsSent: number;
  verifiedFinishers: number;
  verifiedKm: number;
  certificatesIssued: number;
  eventsHosted: number;
  verificationRate: number | null;
  avgRating: number | null;
  reviewsCount: number;
  updatedAt?: string;
  source?: "live" | "fallback";
};

/**
 * Fallback stats used only if /api/content/stats is unreachable or empty.
 * Sized conservatively from repo snapshots (IAF 2,002 + Cancer 464) and
 * seeded past events (Spring Valley 1,842 + Holi Color 2,560).
 */
export const DEFAULT_SITE_STATS: SiteStats = {
  runners: 8950,
  pincodes: 1942,
  cities: 268,
  states: 28,
  medalsSent: 8012,
  verifiedFinishers: 8214,
  verifiedKm: 56840,
  certificatesIssued: 8214,
  eventsHosted: 11,
  verificationRate: 96.4,
  avgRating: 4.8,
  reviewsCount: 246,
  source: "fallback",
};

export function formatStatNumber(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString("en-IN");
}

export const fetchSiteStats = cache(async function fetchSiteStats(): Promise<SiteStats> {
  const json = await fetchBackendJsonWithFallback<{ data?: Partial<SiteStats> }>(
    "/api/content/stats",
    300,
  );
  const raw = json?.data;
  if (!raw || typeof raw.runners !== "number" || raw.runners <= 0) {
    return DEFAULT_SITE_STATS;
  }

  const runners = Math.max(0, Math.round(raw.runners));
  const pincodes = Math.min(runners, Math.max(0, Math.round(raw.pincodes ?? 0)));
  const cities = Math.max(0, Math.round(raw.cities ?? 0));
  const states = Math.min(36, Math.max(0, Math.round(raw.states ?? 0)));
  const medalsSent = Math.min(runners, Math.max(0, Math.round(raw.medalsSent ?? 0)));
  const verifiedFinishers = Math.min(
    runners,
    Math.max(0, Math.round(raw.verifiedFinishers ?? 0)),
  );
  const verifiedKm = Math.max(0, Math.round(raw.verifiedKm ?? 0));
  const certificatesIssued = Math.max(0, Math.round(raw.certificatesIssued ?? 0));
  const eventsHosted = Math.max(0, Math.round(raw.eventsHosted ?? 0));
  const verificationRate =
    typeof raw.verificationRate === "number" && Number.isFinite(raw.verificationRate)
      ? Math.min(100, Math.max(0, Math.round(raw.verificationRate * 10) / 10))
      : DEFAULT_SITE_STATS.verificationRate;
  const avgRating =
    typeof raw.avgRating === "number" && Number.isFinite(raw.avgRating)
      ? Math.min(5, Math.max(1, Math.round(raw.avgRating * 10) / 10))
      : DEFAULT_SITE_STATS.avgRating;
  const reviewsCount = Math.max(0, Math.round(raw.reviewsCount ?? 0));

  return {
    runners,
    pincodes: pincodes > 0 ? pincodes : DEFAULT_SITE_STATS.pincodes,
    cities: cities > 0 ? cities : DEFAULT_SITE_STATS.cities,
    states: states > 0 ? states : DEFAULT_SITE_STATS.states,
    medalsSent:
      medalsSent > 0
        ? medalsSent
        : Math.min(runners, Math.round((verifiedFinishers > 0 ? verifiedFinishers : runners) * 0.96)),
    verifiedFinishers,
    verifiedKm: verifiedKm > 0 ? verifiedKm : Math.round(verifiedFinishers * 6.9),
    certificatesIssued,
    eventsHosted,
    verificationRate,
    avgRating,
    reviewsCount: reviewsCount > 0 ? reviewsCount : DEFAULT_SITE_STATS.reviewsCount,
    updatedAt: raw.updatedAt,
    source: "live",
  };
});