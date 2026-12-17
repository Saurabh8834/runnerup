import { useSyncExternalStore } from "react";
import { resilientFetch } from "./api";

const STORAGE_KEY = "ru_affiliate_v1";
const COOKIE_NAME = "ru_ref";
const AFFILIATE_CHANGE_EVENT = "ru-affiliate-change";
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days
const trackedClicksInMemory = new Set<string>();
const trackedCheckoutsInMemory = new Set<string>();

const GENERIC_UTM_SOURCES = new Set([
  "INSTAGRAM",
  "IG",
  "FACEBOOK",
  "FB",
  "META",
  "GOOGLE",
  "WHATSAPP",
  "WA",
  "YOUTUBE",
  "YT",
  "TWITTER",
  "LINKEDIN",
  "EMAIL",
  "NEWSLETTER",
  "DIRECT",
  "ORGANIC",
  "REFERRAL",
  "WEBSITE",
  "RUNNERUP",
  "SHARE",
  "STORY",
  "BIO",
  "REEL",
  "REELS",
  "ADS",
  "CPC",
  "SOCIAL",
]);

export type StoredAffiliate = {
  code: string;
  attributionSource: string;
  sourceUrl: string;
  capturedAt: string;
};

export function normalizeAffiliateCode(raw?: string | null): string {
  if (!raw) return "";
  // Strip accidental double-query or fragment suffixes (e.g. "?ref=CODE?fbclid=...")
  const cleaned = raw.trim().split(/[?&#/]/)[0] ?? "";
  return cleaned
    .trim()
    .toUpperCase()
    .replace(/^@/, "")
    .replace(/[^A-Z0-9]/g, "");
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function persistAffiliate(entry: StoredAffiliate) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // ignore storage errors in restricted webviews
  }

  try {
    const host = window.location.hostname.toLowerCase();
    const isProdDomain = host === "runnerup.in" || host.endsWith(".runnerup.in");
    const domainAttr = isProdDomain ? "; Domain=.runnerup.in; Secure" : "";
    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(entry.code)}; Max-Age=${MAX_AGE_SECONDS}; Path=/; SameSite=Lax${domainAttr}`;
  } catch {
    // ignore cookie errors
  }

  try {
    window.dispatchEvent(new Event(AFFILIATE_CHANGE_EVENT));
  } catch {
    // ignore
  }
}

function clearPersistedAffiliate() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  try {
    const host = window.location.hostname.toLowerCase();
    const isProdDomain = host === "runnerup.in" || host.endsWith(".runnerup.in");
    const domainAttr = isProdDomain ? "; Domain=.runnerup.in; Secure" : "";
    document.cookie = `${COOKIE_NAME}=; Max-Age=0; Path=/; SameSite=Lax${domainAttr}`;
  } catch {
    // ignore
  }
  try {
    window.dispatchEvent(new Event(AFFILIATE_CHANGE_EVENT));
  } catch {
    // ignore
  }
}

export function getStoredAffiliate(): StoredAffiliate | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredAffiliate;
      const ageMs = Date.now() - Date.parse(parsed.capturedAt || "");
      if (parsed.code && (!Number.isFinite(ageMs) || ageMs <= MAX_AGE_SECONDS * 1000)) {
        return parsed;
      }
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }

  const cookieCode = normalizeAffiliateCode(readCookie(COOKIE_NAME));
  if (cookieCode && cookieCode.length >= 3) {
    return {
      code: cookieCode,
      attributionSource: `Link (?ref=${cookieCode})`,
      sourceUrl: window.location.href.slice(0, 300),
      capturedAt: new Date().toISOString(),
    };
  }

  // Final fallback for restricted in-app webviews with storage & cookies disabled
  const params = new URLSearchParams(window.location.search);
  const directCode = normalizeAffiliateCode(
    params.get("ref") || params.get("partner") || params.get("collab") || params.get("aff"),
  );
  if (directCode && directCode.length >= 3) {
    return {
      code: directCode,
      attributionSource: `Promo Link (?ref=${directCode})`,
      sourceUrl: window.location.href.slice(0, 300),
      capturedAt: new Date().toISOString(),
    };
  }

  return null;
}

export function appendAffiliateRef(href: string, explicitCode?: string | null): string {
  const code = normalizeAffiliateCode(explicitCode) || getStoredAffiliate()?.code || "";
  if (!code || /[?&]ref=/i.test(href)) return href;
  const separator = href.includes("?") ? "&" : "?";
  return `${href}${separator}ref=${encodeURIComponent(code)}`;
}

function subscribeAffiliateChange(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(AFFILIATE_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(AFFILIATE_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function useAffiliateCode(): string | null {
  return useSyncExternalStore(
    subscribeAffiliateChange,
    () => getStoredAffiliate()?.code ?? null,
    () => null,
  );
}

export function setManualAffiliate(rawCode: string, sourceLabel?: string): StoredAffiliate | null {
  if (typeof window === "undefined") return null;
  const code = normalizeAffiliateCode(rawCode);
  if (!code || code.length < 3) return null;
  const entry: StoredAffiliate = {
    code,
    attributionSource: sourceLabel || `Checkout Code (${code})`,
    sourceUrl: window.location.href.slice(0, 300),
    capturedAt: new Date().toISOString(),
  };
  persistAffiliate(entry);
  return entry;
}

function trackCheckoutStageIfNeeded(code: string, eventSlug?: string) {
  if (typeof window === "undefined") return;
  if (!window.location.pathname.startsWith("/register")) return;
  const checkoutKey = `ru_ref_checkout_${code}`;
  let alreadyTracked = trackedCheckoutsInMemory.has(checkoutKey);
  if (!alreadyTracked) {
    try {
      alreadyTracked = Boolean(window.sessionStorage.getItem(checkoutKey));
    } catch {
      // ignore
    }
  }
  if (alreadyTracked) return;

  trackedCheckoutsInMemory.add(checkoutKey);
  void resilientFetch("/api/partners/track-click", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      eventSlug,
      pathname: window.location.pathname,
      stage: "checkout",
    }),
    timeoutMs: 8000,
  })
    .then((res) => {
      if (!res.ok) return;
      try {
        window.sessionStorage.setItem(checkoutKey, "1");
      } catch {
        // ignore
      }
    })
    .catch(() => {
      trackedCheckoutsInMemory.delete(checkoutKey);
    });
}

export function captureAffiliateFromUrl(): StoredAffiliate | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const previousStored = getStoredAffiliate();

  const explicitRef =
    params.get("ref") ||
    params.get("partner") ||
    params.get("collab") ||
    params.get("aff");

  const utmSourceParam = params.get("utm_source");
  const normalizedExplicit = normalizeAffiliateCode(explicitRef);
  const normalizedUtm = normalizeAffiliateCode(utmSourceParam);

  let code = "";
  let fromUtmFallback = false;

  if (normalizedExplicit && normalizedExplicit.length >= 3) {
    code = normalizedExplicit;
  } else if (
    normalizedUtm &&
    normalizedUtm.length >= 3 &&
    !GENERIC_UTM_SOURCES.has(normalizedUtm) &&
    !previousStored
  ) {
    // Only treat utm_source as an affiliate code when no explicit ref or existing attribution is present
    code = normalizedUtm;
    fromUtmFallback = true;
  }

  if (!code) {
    if (previousStored?.code) {
      const eventSlug = params.get("event")?.trim() || undefined;
      trackCheckoutStageIfNeeded(previousStored.code, eventSlug);
    }
    return previousStored;
  }

  const utmSource = params.get("utm_source");
  const utmMedium = params.get("utm_medium");
  const sourceLabel = [utmSource, utmMedium].filter(Boolean).join(" / ");
  const entry: StoredAffiliate = {
    code,
    attributionSource:
      previousStored?.code === code && previousStored.attributionSource
        ? previousStored.attributionSource
        : sourceLabel
          ? `${sourceLabel} (?ref=${code})`
          : `Promo Link (?ref=${code})`,
    sourceUrl:
      previousStored?.code === code && previousStored.sourceUrl
        ? previousStored.sourceUrl
        : window.location.href.slice(0, 300),
    capturedAt:
      previousStored?.code === code && previousStored.capturedAt
        ? previousStored.capturedAt
        : new Date().toISOString(),
  };

  persistAffiliate(entry);

  // Deduplicate once per session per partner code (do not double-count /events -> /register navigation)
  const sessionKey = `ru_ref_clicked_${code}`;
  const eventSlug = params.get("event")?.trim() || undefined;
  let alreadyTracked = trackedClicksInMemory.has(sessionKey);
  if (!alreadyTracked) {
    try {
      alreadyTracked = Boolean(window.sessionStorage.getItem(sessionKey));
    } catch {
      // sessionStorage blocked in restricted webview; rely on in-memory dedup
    }
  }

  if (!alreadyTracked) {
    trackedClicksInMemory.add(sessionKey);
    void resilientFetch("/api/partners/track-click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        eventSlug,
        pathname: window.location.pathname,
        stage: "landing",
      }),
      timeoutMs: 8000,
    })
      .then(async (res) => {
        if (!res.ok) return;
        try {
          window.sessionStorage.setItem(sessionKey, "1");
        } catch {
          // ignore
        }
        const json = await res.json().catch(() => null);
        const result = json?.data;
        if (!result) return;
        if (result.valid && result.code) {
          if (result.code !== entry.code) {
            persistAffiliate({ ...entry, code: result.code });
          }
        } else if (result.valid === false) {
          // Do not let an unknown/invalid tag (or utm_source) wipe a previously valid partner attribution
          if (previousStored && previousStored.code !== entry.code) {
            persistAffiliate(previousStored);
          } else if (fromUtmFallback) {
            clearPersistedAffiliate();
          }
        }
      })
      .catch(() => {
        trackedClicksInMemory.delete(sessionKey);
      });
  }

  trackCheckoutStageIfNeeded(code, eventSlug);

  return entry;
}
