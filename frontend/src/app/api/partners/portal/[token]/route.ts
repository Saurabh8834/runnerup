import { NextResponse } from "next/server";
import { fetchPartnerBackend } from "../../../../../lib/partner-proxy";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const cleanToken = decodeURIComponent(token || "").trim().replace(/\/+$/, "");

  if (!cleanToken) {
    return NextResponse.json(
      { error: { message: "Partner tracking portal not found" } },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const result = await fetchPartnerBackend(
    `/api/partners/portal/${encodeURIComponent(cleanToken)}`,
    { method: "GET" },
  );

  if (!result) {
    return NextResponse.json(
      { error: { message: "Partner portal service is temporarily reconnecting. Please tap Retry." } },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  });
}
