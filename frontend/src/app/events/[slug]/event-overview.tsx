"use client";

import Link from "next/link";
import {
  Activity,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock3,
  HelpCircle,
  MapPin,
  PackageCheck,
  Smartphone,
  Sparkles,
  Truck,
} from "lucide-react";
import type { PublicEvent } from "../../data/events";
import { Reveal, SectionHeader } from "./reveal";

const NAV_ITEMS = [
  { id: "overview", label: "Event Overview", icon: Sparkles },
  { id: "rewards", label: "Kit & Rewards", icon: Award },
  { id: "how-it-works", label: "How It Works", icon: Activity },
  { id: "event-guide", label: "Apps, Rules & Delivery", icon: Smartphone },
  { id: "reviews", label: "Runner Reviews", icon: CheckCircle2 },
  { id: "faq", label: "FAQ", icon: HelpCircle },
];

export function EventQuickNav() {
  return (
    <nav
      aria-label="Event page sections"
      className="border-b border-white/10 bg-[#0a0f16]/95 backdrop-blur-md"
    >
      <div className="container-page max-w-6xl mx-auto px-4 sm:px-6">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-2.5 sm:justify-center">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-bold text-zinc-300 transition-all hover:border-amber-400/40 hover:bg-amber-500/15 hover:text-amber-300"
            >
              <Icon className="h-3.5 w-3.5 text-amber-400" />
              <span>{label}</span>
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
}

export function EventOverview({ event }: { event: PublicEvent }) {
  const isFarmersDay =
    event.slug.includes("farmer") ||
    event.name.toLowerCase().includes("farmer");
  const isKineticRun =
    event.slug.includes("kinetic") ||
    event.name.toLowerCase().includes("kinetic");

  const quickFacts = [
    {
      icon: CalendarDays,
      label: "Event Window",
      value: event.date,
      sub: "Run on any day & time inside this window",
      accent: "text-amber-400 bg-amber-500/15 border-amber-500/30",
    },
    {
      icon: MapPin,
      label: "Location",
      value: "Anywhere in India",
      sub: "Park, road, village trail, or indoor treadmill",
      accent: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
    },
    {
      icon: Activity,
      label: "Activities & Distances",
      value: "Run · Walk · Cycle",
      sub: event.distance,
      accent: "text-sky-400 bg-sky-500/15 border-sky-500/30",
    },
    {
      icon: Clock3,
      label: "Pace & Cutoff",
      value: "No Time Limit",
      sub: "Walkers & beginners earn the exact same medal",
      accent: "text-violet-400 bg-violet-500/15 border-violet-500/30",
    },
    {
      icon: Smartphone,
      label: "Tracking & Proof",
      value: "Any Fitness App",
      sub: "Strava, Garmin, NRC, Apple/Google Fit, or treadmill photo",
      accent: "text-cyan-400 bg-cyan-500/15 border-cyan-500/30",
    },
    {
      icon: Truck,
      label: "Medal Dispatch",
      value: "7–10 Business Days",
      sub: "Free tracked courier delivery across all India pincodes",
      accent: "text-rose-400 bg-rose-500/15 border-rose-500/30",
    },
  ];

  const storyBadge = isFarmersDay
    ? "Kisan Diwas Tribute · Dual-Sided Medal"
    : isKineticRun
      ? "National Momentum Challenge"
      : "Official Virtual Challenge";

  const extraStoryPoints = isFarmersDay
    ? [
        "Front crest honors 'Respect the Hands That Feed Us' with 3D sculpted relief.",
        "Back crest carries 'We Run Today For A Better Tomorrow · Live Long Farmers'.",
        "Every finisher kit includes the solid metal medal, custom keychain & fridge magnet.",
      ]
    : isKineticRun
      ? [
          "3D winged Kinetic Finisher Medal crafted in heavyweight die-cast solid metal.",
          "Open to runners, walkers, and cyclists of every experience level across India.",
          "Top 3 fastest verified finishers earn an exclusive Premium Podium Hoodie.",
        ]
      : [
          "Complete your chosen distance anywhere on your own schedule during the event window.",
          "Upload your GPS screenshot or treadmill console photo on your Athlete Dashboard.",
          "Earn your official solid metal medal, digital bib, and QR-verified e-certificate.",
        ];

  return (
    <section
      id="overview"
      className="scroll-mt-28 border-b border-white/10 py-10 sm:py-14 bg-gradient-to-b from-[#080c10] to-[#0b1118]"
    >
      <div className="container-page max-w-6xl mx-auto px-4 sm:px-6">
        <SectionHeader
          eyebrow="At a glance"
          title={
            <>
              Know the event in{" "}
              <span className="text-gradient-premium">15 seconds</span>
            </>
          }
          lead="All key dates, distances, tracking options, and delivery details in one clear view."
        />

        {/* Quick 6-Fact Snapshot Grid */}
        <div className="mt-8 sm:mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {quickFacts.map(({ icon: Icon, label, value, sub, accent }, idx) => (
            <Reveal key={label} delay={idx * 0.04}>
              <div className="h-full rounded-2xl border border-white/10 bg-[#101720]/90 p-4 sm:p-5 transition-all duration-200 hover:border-amber-400/35 hover:bg-[#131c27]">
                <div className="flex items-start gap-3.5">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.65rem] font-black uppercase tracking-widest text-zinc-400">
                      {label}
                    </p>
                    <p className="mt-0.5 text-sm sm:text-base font-extrabold text-white leading-snug">
                      {value}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {sub}
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        {/* About This Challenge & Story */}
        <Reveal delay={0.18}>
          <div className="mt-6 sm:mt-8 rounded-3xl border border-white/10 bg-gradient-to-br from-[#121a24] via-[#0e151e] to-[#0a0f16] p-5 sm:p-7">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[0.68rem] font-black uppercase tracking-wider text-emerald-300">
                  <PackageCheck className="h-3.5 w-3.5" />
                  {storyBadge}
                </span>
                <h3 className="text-lg sm:text-2xl font-black tracking-tight text-white">
                  About {event.name}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-zinc-300">
                  {event.description}
                </p>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-black/35 p-4 sm:p-5 space-y-2.5">
                <p className="text-[0.68rem] font-black uppercase tracking-widest text-amber-400">
                  What Makes This Edition Special
                </p>
                <ul className="space-y-2">
                  {extraStoryPoints.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2 text-xs leading-relaxed text-zinc-300"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[0.7rem] text-zinc-400">
                  <span>New to virtual runs?</span>
                  <Link
                    href="/what-is-virtual-run"
                    className="font-bold text-amber-400 hover:text-amber-300 underline underline-offset-4"
                  >
                    Read 1-minute guide →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
