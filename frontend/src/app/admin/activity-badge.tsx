"use client";

export type ActivityTypeMeta = {
  key: string;
  label: string;
  shortLabel: string;
  icon: string;
  badgeClass: string;
};

export const ACTIVITY_TYPE_META: Record<string, ActivityTypeMeta> = {
  running: {
    key: "running",
    label: "Running",
    shortLabel: "Run",
    icon: "🏃",
    badgeClass: "border-sky-500/35 bg-sky-500/15 text-sky-300",
  },
  walking: {
    key: "walking",
    label: "Walking",
    shortLabel: "Walk",
    icon: "🚶",
    badgeClass: "border-amber-500/35 bg-amber-500/15 text-amber-300",
  },
  cycling: {
    key: "cycling",
    label: "Cycling",
    shortLabel: "Cycle",
    icon: "🚴",
    badgeClass: "border-violet-500/35 bg-violet-500/15 text-violet-300",
  },
};

export function resolveActivityType(activityType?: string | null): ActivityTypeMeta {
  const key = (activityType || "running").trim().toLowerCase();
  return (
    ACTIVITY_TYPE_META[key] ?? {
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      shortLabel: key.charAt(0).toUpperCase() + key.slice(1),
      icon: "•",
      badgeClass: "border-white/15 bg-white/5 text-[var(--muted)]",
    }
  );
}

export function ActivityTypeBadge({
  activityType,
  compact = false,
  className = "",
}: {
  activityType?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const meta = resolveActivityType(activityType);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold whitespace-nowrap ${
        compact ? "px-2 py-0.5 text-[10px] leading-tight" : "px-2.5 py-0.5 text-[11px] leading-tight"
      } ${meta.badgeClass} ${className}`.trim()}
      title={`Registered category: ${meta.label}`}
    >
      <span aria-hidden className="text-[0.95em] leading-none">
        {meta.icon}
      </span>
      <span>{meta.label}</span>
    </span>
  );
}
