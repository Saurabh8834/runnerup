const TRAFFIC_STORAGE_KEY = "ru_traffic_v1";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export type TrafficChannel =
  | "PARTNER"
  | "META_ADS"
  | "GOOGLE_ADS"
  | "INSTAGRAM"
  | "ORGANIC"
  | "CAMPAIGN"
  | "DIRECT";

export type StoredTrafficSource = {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  fbclid?: string;
  gclid?: string;
  trafficChannel: TrafficChannel;
  landingUrl: string;
  referrerUrl?: string;
  capturedAt: string;
};

function classifyChannel(params: {
  hasPartner?: boolean;
  utmSource?: string;
  utmMedium?: string;
  fbclid?: string;
  gclid?: string;
  referrerUrl?: string;
  userAgent?: string;
}): TrafficChannel {
  if (params.hasPartner) return "PARTNER";

  const src = (params.utmSource || "").toLowerCase();
  const med = (params.utmMedium || "").toLowerCase();
  const ref = (params.referrerUrl || "").toLowerCase();
  const ua = (params.userAgent || "").toLowerCase();

  const isPaidMedium = ["cpc", "ppc", "paid", "paidsocial", "paid_social", "ads", "ad"].some((m) =>
    med.includes(m),
  );

  if (
    params.fbclid ||
    ((src === "fb" || src === "facebook" || src === "ig" || src === "instagram" || src === "meta") &&
      (isPaidMedium || Boolean(params.fbclid)))
  ) {
    return "META_ADS";
  }

  if (params.gclid || (src.includes("google") && isPaidMedium)) {
    return "GOOGLE_ADS";
  }

  if (
    src === "ig" ||
    src === "instagram" ||
    ref.includes("instagram.com") ||
    ref.includes("l.instagram.com") ||
    ua.includes("instagram")
  ) {
    return "INSTAGRAM";
  }

  if (/fban|fbav|fb_iab|fbios|facebook/.test(ua) || ref.includes("facebook.com") || ref.includes("l.facebook.com")) {
    return "META_ADS";
  }

  if (ref.includes("google.") || ref.includes("bing.") || ref.includes("duckduckgo.") || ref.includes("yahoo.")) {
    return "ORGANIC";
  }

  if (src) {
    return "CAMPAIGN";
  }

  return "DIRECT";
}

function readUserAgent(): string {
  return typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
}

function readExternalReferrer(): string | undefined {
  if (typeof document === "undefined" || !document.referrer) return undefined;
  try {
    const u = new URL(document.referrer);
    if (u.hostname.endsWith("runnerup.in") || u.hostname === "localhost" || u.hostname === "127.0.0.1") {
      return undefined;
    }
    return document.referrer.slice(0, 500);
  } catch {
    return undefined;
  }
}

function clampMeta(value: string | null | undefined, maxLength: number): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

export function getStoredTrafficSource(): StoredTrafficSource | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TRAFFIC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredTrafficSource;
      const ageMs = Date.now() - Date.parse(parsed.capturedAt || "");
      if (parsed.trafficChannel && (!Number.isFinite(ageMs) || ageMs <= MAX_AGE_MS)) {
        return {
          ...parsed,
          utmSource: clampMeta(parsed.utmSource, 200),
          utmMedium: clampMeta(parsed.utmMedium, 200),
          utmCampaign: clampMeta(parsed.utmCampaign, 300),
          fbclid: clampMeta(parsed.fbclid, 1000),
          gclid: clampMeta(parsed.gclid, 1000),
          landingUrl: clampMeta(parsed.landingUrl, 1000) || window.location.href.slice(0, 1000),
          referrerUrl: clampMeta(parsed.referrerUrl, 1000),
        };
      }
      window.localStorage.removeItem(TRAFFIC_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }

  const params = new URLSearchParams(window.location.search);
  const utmSource = clampMeta(params.get("utm_source"), 200);
  const utmMedium = clampMeta(params.get("utm_medium"), 200);
  const utmCampaign = clampMeta(params.get("utm_campaign"), 300);
  const fbclid = clampMeta(params.get("fbclid"), 1000);
  const gclid = clampMeta(params.get("gclid"), 1000);
  const hasPartner = Boolean(params.get("ref") || params.get("partner") || params.get("collab") || params.get("aff"));
  const referrerUrl = clampMeta(readExternalReferrer(), 1000);
  const userAgent = readUserAgent();

  return {
    utmSource,
    utmMedium,
    utmCampaign,
    fbclid,
    gclid,
    trafficChannel: classifyChannel({ hasPartner, utmSource, utmMedium, fbclid, gclid, referrerUrl, userAgent }),
    landingUrl: window.location.href.slice(0, 1000),
    referrerUrl,
    capturedAt: new Date().toISOString(),
  };
}

export function captureTrafficSourceFromUrl(hasActivePartner = false): StoredTrafficSource | null {
  if (typeof window === "undefined") return null;
  const existing = getStoredTrafficSource();
  const params = new URLSearchParams(window.location.search);

  const utmSource = clampMeta(params.get("utm_source"), 200) || clampMeta(existing?.utmSource, 200);
  const utmMedium = clampMeta(params.get("utm_medium"), 200) || clampMeta(existing?.utmMedium, 200);
  const utmCampaign = clampMeta(params.get("utm_campaign"), 300) || clampMeta(existing?.utmCampaign, 300);
  const fbclid = clampMeta(params.get("fbclid"), 1000) || clampMeta(existing?.fbclid, 1000);
  const gclid = clampMeta(params.get("gclid"), 1000) || clampMeta(existing?.gclid, 1000);
  const referrerUrl = clampMeta(existing?.referrerUrl, 1000) || clampMeta(readExternalReferrer(), 1000);
  const hasPartner =
    hasActivePartner ||
    Boolean(params.get("ref") || params.get("partner") || params.get("collab") || params.get("aff"));

  const nextChannel = classifyChannel({
    hasPartner,
    utmSource,
    utmMedium,
    fbclid,
    gclid,
    referrerUrl,
    userAgent: readUserAgent(),
  });

  // Preserve stronger initial channel unless upgraded to PARTNER or paid ad
  const resolvedChannel =
    nextChannel === "DIRECT" && existing?.trafficChannel && existing.trafficChannel !== "DIRECT"
      ? existing.trafficChannel
      : nextChannel;

  const entry: StoredTrafficSource = {
    utmSource,
    utmMedium,
    utmCampaign,
    fbclid,
    gclid,
    trafficChannel: resolvedChannel,
    landingUrl: clampMeta(existing?.landingUrl, 1000) || window.location.href.slice(0, 1000),
    referrerUrl,
    capturedAt: existing?.capturedAt || new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(TRAFFIC_STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // ignore storage errors
  }

  return entry;
}
