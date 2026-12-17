"use client";

export type TrafficSourceFields = {
  trafficChannel?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  fbclid?: string | null;
  gclid?: string | null;
  affiliateAttrib?: { code: string; status: string } | null;
};

export type TrafficChannelMeta = {
  key: string;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
};

export const TRAFFIC_CHANNEL_META: Record<string, TrafficChannelMeta> = {
  META_ADS: {
    key: "META_ADS",
    label: "Instagram / Meta Ad",
    shortLabel: "Instagram Ad",
    badgeClass: "border-pink-500/35 bg-pink-500/15 text-pink-300",
    dotClass: "bg-pink-400",
  },
  PARTNER: {
    key: "PARTNER",
    label: "Partner Referral",
    shortLabel: "Partner",
    badgeClass: "border-orange-500/35 bg-orange-500/15 text-orange-300",
    dotClass: "bg-orange-400",
  },
  INSTAGRAM: {
    key: "INSTAGRAM",
    label: "Instagram Organic / Bio",
    shortLabel: "Instagram",
    badgeClass: "border-rose-500/35 bg-rose-500/15 text-rose-300",
    dotClass: "bg-rose-400",
  },
  GOOGLE_ADS: {
    key: "GOOGLE_ADS",
    label: "Google Ad",
    shortLabel: "Google Ad",
    badgeClass: "border-sky-500/35 bg-sky-500/15 text-sky-300",
    dotClass: "bg-sky-400",
  },
  ORGANIC: {
    key: "ORGANIC",
    label: "Organic Search / Social",
    shortLabel: "Organic",
    badgeClass: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400",
  },
  CAMPAIGN: {
    key: "CAMPAIGN",
    label: "Tagged Campaign",
    shortLabel: "Campaign",
    badgeClass: "border-violet-500/35 bg-violet-500/15 text-violet-300",
    dotClass: "bg-violet-400",
  },
  DIRECT: {
    key: "DIRECT",
    label: "Direct Visit",
    shortLabel: "Direct",
    badgeClass: "border-slate-500/30 bg-slate-500/15 text-slate-300",
    dotClass: "bg-slate-400",
  },
  LEGACY: {
    key: "LEGACY",
    label: "Pre-tracking (Legacy)",
    shortLabel: "Pre-tracking",
    badgeClass: "border-white/10 bg-white/[0.04] text-[var(--muted)]",
    dotClass: "bg-slate-500",
  },
};

export const TRAFFIC_CHANNEL_ORDER = [
  "META_ADS",
  "PARTNER",
  "INSTAGRAM",
  "GOOGLE_ADS",
  "ORGANIC",
  "CAMPAIGN",
  "DIRECT",
  "LEGACY",
] as const;

export function resolveTrafficSource(source?: TrafficSourceFields | null) {
  const partnerCode = source?.affiliateAttrib?.code ?? null;
  const rawChannel = partnerCode ? "PARTNER" : source?.trafficChannel?.toUpperCase() || "LEGACY";
  const meta = TRAFFIC_CHANNEL_META[rawChannel] ?? {
    key: rawChannel,
    label: rawChannel,
    shortLabel: rawChannel,
    badgeClass: "border-white/15 bg-white/5 text-[var(--muted)]",
    dotClass: "bg-slate-400",
  };

  const parts: string[] = [];
  if (partnerCode) parts.push(`Code: ${partnerCode}`);
  if (source?.utmCampaign) parts.push(source.utmCampaign);
  else if (source?.utmSource) {
    parts.push(source.utmMedium ? `${source.utmSource} / ${source.utmMedium}` : source.utmSource);
  }
  if (source?.fbclid && !parts.some((p) => p.includes("fbclid"))) parts.push("fbclid");
  if (source?.gclid && !parts.some((p) => p.includes("gclid"))) parts.push("gclid");

  const detail = parts.join(" · ");
  const title =
    rawChannel === "LEGACY"
      ? "Registered before traffic-source tracking was enabled"
      : detail
        ? `${meta.label} (${detail})`
        : meta.label;

  return { meta, partnerCode, detail, title, channel: rawChannel };
}

export function TrafficSourceBadge({
  source,
  compact = false,
  showDetails = false,
}: {
  source?: TrafficSourceFields | null;
  compact?: boolean;
  showDetails?: boolean;
}) {
  const { meta, partnerCode, detail, title } = resolveTrafficSource(source);
  const label = partnerCode
    ? compact
      ? `Partner · ${partnerCode}`
      : `Partner (${partnerCode})`
    : compact
      ? meta.shortLabel
      : meta.label;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" title={title}>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap ${meta.badgeClass}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
        {label}
      </span>
      {showDetails && detail && !partnerCode ? (
        <span className="text-[11px] text-[var(--muted)] truncate max-w-[180px]">{detail}</span>
      ) : null}
    </span>
  );
}
