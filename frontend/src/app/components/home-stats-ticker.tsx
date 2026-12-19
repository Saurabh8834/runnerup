import { Award, ShieldCheck, Star, Users } from "lucide-react";
import {
  DEFAULT_SITE_STATS,
  formatStatNumber,
  type SiteStats,
} from "../../lib/events-api";

export function HomeStatsTicker({ stats: liveStats }: { stats?: SiteStats }) {
  const data = liveStats ?? DEFAULT_SITE_STATS;
  const statesLabel =
    data.states >= 28 ? `${data.states} Indian states & UTs` : `Across ${data.states} states & UTs`;
  const verificationValue =
    data.verificationRate != null ? `${data.verificationRate.toFixed(1)}%` : "96.4%";
  const ratingValue = data.avgRating != null ? `${data.avgRating.toFixed(1)} / 5.0` : "4.8 / 5.0";
  const reviewsSubtext =
    data.reviewsCount > 0
      ? `From ${formatStatNumber(data.reviewsCount)} Verified Reviews`
      : "From Verified Finisher Reviews";

  const stats = [
    {
      icon: Users,
      value: formatStatNumber(data.runners),
      label: "Registered Runners",
      subtext: statesLabel,
      accent: "text-sky-400",
      glow: "rgba(56,189,248,0.35)",
      topBorder: "bg-sky-400 shadow-[0_0_12px_#38bdf8]",
      cardBorder: "border-sky-500/20 hover:border-sky-500/50",
    },
    {
      icon: Award,
      value: formatStatNumber(data.medalsSent),
      label: "Metal Medals Shipped",
      subtext: "Free Doorstep Delivery",
      accent: "text-[#ff4b26]",
      glow: "rgba(255,75,38,0.45)",
      topBorder: "bg-[#ff4b26] shadow-[0_0_12px_#ff4b26]",
      cardBorder: "border-[#ff4b26]/30 hover:border-[#ff4b26]/60",
    },
    {
      icon: ShieldCheck,
      value: verificationValue,
      label: "GPS Verification Rate",
      subtext: "Strava, Garmin, Apple & NRC",
      accent: "text-emerald-400",
      glow: "rgba(34,197,94,0.35)",
      topBorder: "bg-emerald-400 shadow-[0_0_12px_#22c55e]",
      cardBorder: "border-emerald-500/20 hover:border-emerald-500/50",
    },
    {
      icon: Star,
      value: ratingValue,
      label: "Runner Satisfaction",
      subtext: reviewsSubtext,
      accent: "text-amber-400 fill-amber-400",
      glow: "rgba(251,191,36,0.35)",
      topBorder: "bg-amber-400 shadow-[0_0_12px_#facc15]",
      cardBorder: "border-amber-500/20 hover:border-amber-500/50",
    },
  ];

  return (
    <section className="relative z-20 pt-6 sm:pt-14 mb-8 sm:mb-14 px-3.5 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* 4 Elevated Athletic Performance Metric Tiles (Zero-Lag Pure CSS) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className={`group relative overflow-hidden rounded-2xl sm:rounded-3xl border bg-[#0d141d]/90 backdrop-blur-xl p-4 sm:p-6 shadow-[0_16px_40px_rgba(0,0,0,0.65)] transition-all duration-300 hover:-translate-y-1 ${stat.cardBorder}`}
            >
              {/* Luminous Top Accent Bar */}
              <div className={`absolute top-0 inset-x-0 h-[2.5px] ${stat.topBorder}`} />

              <div className="flex flex-col items-center text-center">
                {/* Icon Circle */}
                <div
                  className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl sm:rounded-2xl border border-white/10 bg-white/5 mb-2.5 sm:mb-3 shadow-inner transition-transform group-hover:scale-105"
                  style={{ boxShadow: `0 0 16px ${stat.glow}` }}
                >
                  <Icon className={`h-5 w-5 sm:h-6 sm:w-6 ${stat.accent}`} />
                </div>

                {/* Giant Value */}
                <span className="font-display font-black text-2xl xs:text-3xl sm:text-4xl lg:text-4xl text-white tracking-tight leading-none drop-shadow-sm">
                  {stat.value}
                </span>

                {/* Metric Label */}
                <span className="mt-2 text-[11px] sm:text-xs font-black uppercase tracking-wider text-[#f8fafc]">
                  {stat.label}
                </span>

                {/* Subtext */}
                <span className="mt-1 text-[10px] sm:text-xs text-slate-400 font-medium leading-tight">
                  {stat.subtext}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
