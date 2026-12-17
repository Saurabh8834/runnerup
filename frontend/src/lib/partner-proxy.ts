import { CLOUD_BACKEND_URL, RAILWAY_FALLBACK_URL } from "./api";

export type PartnerBackendResponse = {
  status: number;
  body: Record<string, unknown>;
};

function getPartnerBackendBases(): string[] {
  if (process.env.NODE_ENV !== "production") {
    return ["http://127.0.0.1:4000", RAILWAY_FALLBACK_URL];
  }
  const configured = (process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const bases = [RAILWAY_FALLBACK_URL, CLOUD_BACKEND_URL];
  if (
    configured &&
    !configured.includes("127.0.0.1") &&
    !configured.includes("localhost") &&
    !bases.includes(configured)
  ) {
    bases.push(configured);
  }
  return bases;
}

/**
 * Queries 24/7 cloud backend (Railway) first with fallback to api.runnerup.in,
 * ensuring partner portals and click tracking never fail when the local laptop is offline.
 */
export async function fetchPartnerBackend(
  path: string,
  init: RequestInit = {},
  timeoutMs = 6000,
): Promise<PartnerBackendResponse | null> {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const bases = getPartnerBackendBases();

  for (const base of bases) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}${cleanPath}`, {
        ...init,
        cache: "no-store",
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          ...(init.headers || {}),
        },
      });

      const contentType = res.headers.get("content-type") || "";
      if (res.status >= 500 || !contentType.includes("application/json")) {
        continue;
      }

      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!json) continue;

      return { status: res.status, body: json };
    } catch {
      // Try next backend candidate
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}
