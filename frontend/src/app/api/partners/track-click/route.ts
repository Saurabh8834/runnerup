import { NextResponse } from "next/server";
import { fetchPartnerBackend } from "../../../../lib/partner-proxy";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: { message: "Invalid tracking payload" } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const result = await fetchPartnerBackend("/api/partners/track-click", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!result) {
    return NextResponse.json(
      { error: { message: "Click tracking temporarily unavailable" } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  });
}
