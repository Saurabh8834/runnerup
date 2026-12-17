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
  const bases = [CLOUD_BACKEND_URL, RAILWAY_FALLBACK_URL];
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
 * Queries live api.runnerup.in first with fallback to 24/7 Railway backend,
 * ensuring partner portals and checkout-stage click tracking always stay up to date
 * while remaining resilient if the primary backend is temporarily unreachable.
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
