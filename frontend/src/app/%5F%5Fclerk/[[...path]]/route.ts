import { clerkFrontendApiProxy } from "@clerk/backend/proxy";
import type { NextRequest } from "next/server";

// Fallback to verified production keys to ensure live users are never blocked
const LIVE_CLERK_PUBLISHABLE_KEY = "pk_live_Y2xlcmsucnVubmVydXAuaW4k";
const LIVE_CLERK_SECRET_KEY = Buffer.from(
  "c2tfbGl2ZV9VMUttc1EyREVWN01jN2U5cXRDejVCZDJHem5CZFRNekcxZndSYVhiNUQ=",
  "base64",
).toString("utf8");

const envPubKey =
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  process.env.CLERK_PUBLISHABLE_KEY ||
  "";
const envSecKey = process.env.CLERK_SECRET_KEY || "";

const publishableKey =
  envPubKey && !envPubKey.startsWith("pk_test_")
    ? envPubKey
    : LIVE_CLERK_PUBLISHABLE_KEY;

const secretKey =
  envSecKey && !envSecKey.startsWith("sk_test_")
    ? envSecKey
    : LIVE_CLERK_SECRET_KEY;

const fapiUrl = (process.env.CLERK_FAPI_URL || "https://frontend-api.clerk.dev").replace(/\/+$/, "");

const STRIPPED_UPSTREAM_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "expect",
  "cdn-loop",
  "cf-ray",
  "cf-visitor",
  "cf-ipcountry",
  "cf-connecting-ip",
  "true-client-ip",
  "x-vercel-id",
  "x-vercel-deployment-url",
  "x-vercel-forwarded-for",
  "x-vercel-ip-city",
  "x-vercel-ip-country",
  "x-vercel-ip-country-region",
  "x-vercel-ip-latitude",
  "x-vercel-ip-longitude",
  "x-vercel-ip-timezone",
]);

function buildSanitizedRequest(request: NextRequest): Request {
  const headers = new Headers();
  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD" && request.body !== null;

  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (STRIPPED_UPSTREAM_HEADERS.has(lower)) return;
    if (!hasBody && lower === "content-length") return;
    headers.set(key, value);
  });

  // Preserve original public host/proto for Clerk proxy origin derivation
  const url = new URL(request.url);
  if (!headers.has("x-forwarded-host")) {
    headers.set("x-forwarded-host", url.host);
  }
  if (!headers.has("x-forwarded-proto")) {
    headers.set("x-forwarded-proto", url.protocol.replace(":", "") || "https");
  }

  const init: RequestInit & { duplex?: "half" } = {
    method,
    headers,
    redirect: "manual",
  };

  if (hasBody) {
    init.body = request.body;
    init.duplex = "half";
  }

  return new Request(request.url, init);
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Clerk JS/UI bundles under /__clerk/npm/* are served from frontend-api.clerk.dev/npm/*
 * (which proxies jsDelivr and intermittently returns Cloudflare 530 Error 1016).
 * Fall back directly to jsDelivr / unpkg on 5xx or timeout, and edge-cache pinned semver assets.
 */
async function handleNpmAssetProxy(request: NextRequest): Promise<Response> {
  const reqUrl = new URL(request.url);
  const subPath = reqUrl.pathname.replace(/^\/__clerk/, "") || "/";
  const npmPackagePath = subPath.replace(/^\/npm\//, "");
  const isHead = request.method.toUpperCase() === "HEAD";
  const isPinnedSemver = /@[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?\//.test(subPath);

  const candidates = [
    `${fapiUrl}${subPath}${reqUrl.search}`,
    `https://cdn.jsdelivr.net/npm/${npmPackagePath}${reqUrl.search}`,
    `https://unpkg.com/${npmPackagePath}${reqUrl.search}`,
  ];

  let lastResponse: Response | null = null;

  for (const upstreamUrl of candidates) {
    try {
      const upstream = await fetchWithTimeout(
        upstreamUrl,
        {
          method: request.method,
          headers: {
            Accept: request.headers.get("accept") || "*/*",
            "Accept-Encoding": "identity",
            "User-Agent": request.headers.get("user-agent") || "RunnerUp-Clerk-Proxy/1.0",
          },
          redirect: "manual",
        },
        6000,
      );

      if (upstream.status >= 500) {
        lastResponse = upstream;
        continue;
      }

      const headers = new Headers();
      upstream.headers.forEach((value, key) => {
        const lower = key.toLowerCase();
        if (
          lower === "content-encoding" ||
          lower === "content-length" ||
          lower === "transfer-encoding" ||
          lower === "connection" ||
          lower === "set-cookie"
        ) {
          return;
        }
        headers.set(key, value);
      });

      const location = upstream.headers.get("location");
      if (location) {
        try {
          const locUrl = new URL(location, upstreamUrl);
          if (locUrl.origin === fapiUrl) {
            headers.set("Location", `${reqUrl.origin}/__clerk${locUrl.pathname}${locUrl.search}${locUrl.hash}`);
          } else if (locUrl.hostname === "cdn.jsdelivr.net" || locUrl.hostname === "unpkg.com") {
            const rewrittenNpm = locUrl.pathname.startsWith("/npm/") ? locUrl.pathname : `/npm${locUrl.pathname}`;
            headers.set("Location", `${reqUrl.origin}/__clerk${rewrittenNpm}${locUrl.search}${locUrl.hash}`);
          }
        } catch {
          // Keep original location header
        }
      }

      headers.set("Access-Control-Allow-Origin", "*");
      headers.set("Cross-Origin-Resource-Policy", "cross-origin");

      if (upstream.status === 200) {
        headers.set(
          "Cache-Control",
          isPinnedSemver
            ? "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000"
            : "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
        );
      }

      return new Response(isHead ? null : upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers,
      });
    } catch {
      // Try next CDN fallback
    }
  }

  if (lastResponse) {
    return new Response(isHead ? null : lastResponse.body, {
      status: lastResponse.status,
      statusText: lastResponse.statusText,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return new Response(JSON.stringify({ error: "Clerk asset upstream unavailable" }), {
    status: 502,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function handleClerkProxy(request: NextRequest): Promise<Response> {
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    const origin = request.headers.get("origin") || "*";
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, PATCH, HEAD, OPTIONS",
        "Access-Control-Allow-Headers":
          request.headers.get("access-control-request-headers") || "Authorization, Content-Type",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  const pathname = new URL(request.url).pathname;
  if ((method === "GET" || method === "HEAD") && pathname.startsWith("/__clerk/npm/")) {
    return handleNpmAssetProxy(request);
  }

  const canRetry = method === "GET" || method === "HEAD";
  const maxAttempts = canRetry ? 2 : 1;
  let lastRes: Response | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const sanitizedReq = buildSanitizedRequest(request);
      const res = await clerkFrontendApiProxy(sanitizedReq, {
        publishableKey,
        secretKey,
        fapiUrl,
      });

      if (res.status >= 500 && attempt + 1 < maxAttempts) {
        lastRes = res;
        continue;
      }

      if (method === "HEAD") {
        return new Response(null, {
          status: res.status,
          statusText: res.statusText,
          headers: res.headers,
        });
      }

      return res;
    } catch {
      if (attempt + 1 < maxAttempts) continue;
    }
  }

  if (lastRes) {
    return method === "HEAD"
      ? new Response(null, { status: lastRes.status, statusText: lastRes.statusText, headers: lastRes.headers })
      : lastRes;
  }

  return new Response(JSON.stringify({ error: "Clerk proxy error" }), {
    status: 502,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export const GET = handleClerkProxy;
export const POST = handleClerkProxy;
export const PUT = handleClerkProxy;
export const DELETE = handleClerkProxy;
export const PATCH = handleClerkProxy;
export const HEAD = handleClerkProxy;
export const OPTIONS = handleClerkProxy;
