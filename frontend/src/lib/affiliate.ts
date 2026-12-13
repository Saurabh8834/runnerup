import { getApiUrl } from "./api";

const STORAGE_KEY = "ru_affiliate_v1";
const COOKIE_NAME = "ru_ref";
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

export type StoredAffiliate = {
  code: string;
  attributionSource: string;
  sourceUrl: string;
  capturedAt: string;
};

export function normalizeAffiliateCode(raw?: string | null): string {
  if (!raw) return "";
  return raw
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

  const cookieCode = readCookie(COOKIE_NAME);
  if (cookieCode) {
    return {
      code: cookieCode,
      attributionSource: `Link (?ref=${cookieCode})`,
      sourceUrl: window.location.href,
      capturedAt: new Date().toISOString(),
    };
  }

  return null;
}

export function captureAffiliateFromUrl(): StoredAffiliate | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const rawRef =
    params.get("ref") ||
    params.get("partner") ||
    params.get("utm_source") ||
    params.get("collab");

  const code = normalizeAffiliateCode(rawRef);
  if (!code || code.length < 3) {
    return getStoredAffiliate();
  }

  const utmSource = params.get("utm_source");
  const utmMedium = params.get("utm_medium");
  const sourceLabel = [utmSource, utmMedium].filter(Boolean).join(" / ");
  const entry: StoredAffiliate = {
    code,
    attributionSource: sourceLabel ? `${sourceLabel} (?ref=${code})` : `Promo Link (?ref=${code})`,
    sourceUrl: window.location.href.slice(0, 300),
    capturedAt: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // ignore
  }

  try {
    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(code)}; Max-Age=${MAX_AGE_SECONDS}; Path=/; SameSite=Lax`;
  } catch {
    // ignore
  }

  const sessionKey = `ru_ref_clicked_${code}_${window.location.pathname}`;
  try {
    if (!window.sessionStorage.getItem(sessionKey)) {
      window.sessionStorage.setItem(sessionKey, "1");
      void fetch(getApiUrl("/api/partners/track-click"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, pathname: window.location.pathname }),
      }).catch(() => null);
    }
  } catch {
    // ignore
  }

  return entry;
}
