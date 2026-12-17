import { fetchPartnerBackend } from "../../../lib/partner-proxy";
import { PartnerPortalClient, type PartnerPortalData } from "./partner-portal-client";

export const dynamic = "force-dynamic";

function safeDecodeToken(raw: string): string {
  try {
    return decodeURIComponent(raw || "").trim().replace(/\/+$/, "");
  } catch {
    return (raw || "").trim().replace(/\/+$/, "");
  }
}

export default async function PartnerPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token: rawToken } = await params;
  const token = safeDecodeToken(rawToken);

  if (!token) {
    return (
      <PartnerPortalClient
        token=""
        initialData={null}
        initialNotFound={true}
        initialError="Please check your collaborator portal URL."
      />
    );
  }

  const result = await fetchPartnerBackend(
    `/api/partners/portal/${encodeURIComponent(token)}`,
    { method: "GET" },
  );

  if (result && result.status >= 200 && result.status < 300 && result.body?.data) {
    return (
      <PartnerPortalClient
        token={token}
        initialData={result.body.data as PartnerPortalData}
      />
    );
  }

  if (result && result.status === 404) {
    const errorMsg =
      typeof (result.body?.error as { message?: unknown } | undefined)?.message === "string"
        ? (result.body.error as { message: string }).message
        : "Partner tracking portal not found";
    return (
      <PartnerPortalClient
        token={token}
        initialData={null}
        initialNotFound={true}
        initialError={errorMsg}
      />
    );
  }

  // Transient upstream failure on SSR: let client retry via resilientFetch
  return (
    <PartnerPortalClient
      token={token}
      initialData={null}
      initialNotFound={false}
      initialError={null}
    />
  );
}
