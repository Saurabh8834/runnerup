"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Crown,
  Medal,
  ShieldCheck,
  Smartphone,
  Timer,
  Truck,
} from "lucide-react";
import type { PublicEvent } from "../../data/events";
import { appendAffiliateRef, useAffiliateCode } from "../../../lib/affiliate";
import { Reveal, SectionHeader } from "./reveal";

type TabKey = "proof" | "rules" | "delivery";

const ACCEPTED_APPS = [
  { name: "Strava", tag: "Most Popular" },
  { name: "Garmin Connect", tag: "GPS Watch" },
  { name: "Nike Run Club", tag: "Free App" },
  { name: "Adidas Running", tag: "Free App" },
  { name: "Apple Fitness", tag: "iOS / Watch" },
  { name: "Google Fit", tag: "Android" },
  { name: "MapMyRun", tag: "GPS App" },
  { name: "Treadmill Console", tag: "Indoor Photo" },
];

export function EventGuideHub({ event }: { event: PublicEvent }) {
  const [activeTab, setActiveTab] = useState<TabKey>("proof");
  const affRef = useAffiliateCode();

  const isFarmersDay =
    event.slug.includes("farmer") ||
    event.name.toLowerCase().includes("farmer");
  const isKinetic =
    event.slug.includes("kinetic") ||
    event.name.toLowerCase().includes("kinetic");

  const podiumReward = isFarmersDay || isKinetic
    ? "Exclusive Premium Podium Hoodie"
    : "Athletic DRI-FIT Podium T-Shirt";

  const tabs: { key: TabKey; label: string; icon: typeof Smartphone }[] = [
    { key: "proof", label: "Apps & Proof Guide", icon: Smartphone },
    { key: "rules", label: "Rules & Podium Prizes", icon: Crown },
    { key: "delivery", label: "Timeline & Delivery", icon: Truck },
  ];

  return (
    <section
      id="event-guide"
      className="scroll-mt-28 border-b border-white/10 py-10 sm:py-14 bg-gradient-to-b from-[#0b1118] to-[#080c10]"
    >
      <div className="container-page max-w-6xl mx-auto px-4 sm:px-6">
        <SectionHeader
          eyebrow="Complete Participant Guide"
          title={
            <>
              Apps, rules &{" "}
              <span className="text-gradient-premium">medal delivery</span>
            </>
          }
          lead="Clear answers on tracking apps, screenshot requirements, podium awards, and courier timelines — before you register."
        />

        {/* Interactive Tab Selector */}
        <Reveal delay={0.08}>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {tabs.map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-extrabold transition-all ${
                    active
                      ? "border-amber-400/60 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/20"
                      : "border-white/10 bg-[#101720] text-zinc-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </Reveal>

        {/* Tab Content Panel */}
        <div className="mt-6 sm:mt-8">
          <AnimatePresence mode="wait">
            {activeTab === "proof" && (
              <motion.div
                key="proof"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="grid gap-5 lg:grid-cols-12"
              >
                {/* Left: Accepted Apps */}
                <div className="lg:col-span-6 rounded-3xl border border-white/10 bg-[#101720]/90 p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-400">
                    <Smartphone className="h-4 w-4" />
                    <span>Supported Tracking Apps & Devices</span>
                  </div>
                  <h3 className="mt-2 text-lg font-extrabold text-white">
                    Track with the app you already use
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    No special watch required. Use any smartphone GPS app outdoors or snap a clear photo of your treadmill console indoors.
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    {ACCEPTED_APPS.map((app) => (
                      <div
                        key={app.name}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2.5"
                      >
                        <span className="text-xs font-bold text-white truncate">
                          {app.name}
                        </span>
                        <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[0.6rem] font-bold text-zinc-400">
                          {app.tag}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: Valid Proof Checklist */}
                <div className="lg:col-span-6 rounded-3xl border border-amber-500/25 bg-gradient-to-b from-amber-500/10 via-[#101720] to-[#0c1219] p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-400">
                      <Camera className="h-4 w-4" />
                      <span>Valid Proof Checklist</span>
                    </div>
                    <h3 className="mt-2 text-lg font-extrabold text-white">
                      Make sure your screenshot shows these 3 things
                    </h3>
                    <ul className="mt-4 space-y-3">
                      <li className="flex items-start gap-2.5 text-xs sm:text-sm text-zinc-200">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span>
                          <strong>Distance Completed:</strong> Equal to or more than your registered category ({event.distance}).
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5 text-xs sm:text-sm text-zinc-200">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span>
                          <strong>Activity Date:</strong> Recorded inside the official event window (<strong>{event.date}</strong>).
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5 text-xs sm:text-sm text-zinc-200">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <span>
                          <strong>Elapsed Time & Activity:</strong> Total duration and mode (Run, Walk, or Cycle) clearly readable.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-white/10 bg-black/45 p-3.5 text-xs text-zinc-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      Upload PNG, JPG, or WebP screenshots directly from your{" "}
                      <Link
                        href="/dashboard"
                        className="font-bold text-amber-400 underline underline-offset-4 hover:text-amber-300"
                      >
                        Athlete Dashboard
                      </Link>
                      . Our team manually verifies every submission.
                    </span>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "rules" && (
              <motion.div
                key="rules"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="grid gap-5 md:grid-cols-2"
              >
                {/* Every Finisher */}
                <div className="rounded-3xl border border-emerald-500/25 bg-[#101720]/90 p-5 sm:p-6">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-[0.68rem] font-black uppercase tracking-wider text-emerald-300">
                    <Medal className="h-3.5 w-3.5" />
                    <span>Guaranteed For All Finishers</span>
                  </div>
                  <h3 className="mt-3 text-lg font-extrabold text-white">
                    Every Verified Finisher Wins
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    Whether you sprint 21 km or enjoy a relaxed 1.5 km morning walk, completing your distance earns the full finisher kit:
                  </p>
                  <ul className="mt-4 space-y-2.5 text-xs sm:text-sm text-zinc-200">
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span>100% Solid Die-Cast Metal Finisher Medal</span>
                    </li>
                    {isFarmersDay && (
                      <li className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span>Custom RunnerUp Keychain &amp; Collectible Fridge Magnet</span>
                      </li>
                    )}
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span>Official Digital Race Bib &amp; QR-Verified E-Certificate</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span>Verified Rank on the Pan-India Leaderboard</span>
                    </li>
                  </ul>
                </div>

                {/* Top 3 Podium & Fair Play */}
                <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-b from-amber-500/10 to-[#101720] p-5 sm:p-6">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-[0.68rem] font-black uppercase tracking-wider text-amber-300">
                    <Crown className="h-3.5 w-3.5" />
                    <span>Top 3 Podium &amp; Fair Play</span>
                  </div>
                  <h3 className="mt-3 text-lg font-extrabold text-white">
                    {podiumReward}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                    Chasing speed? The top 3 fastest verified athletes on the official leaderboard earn our {podiumReward.toLowerCase()} in addition to the finisher box.
                  </p>

                  <div className="mt-4 rounded-2xl border border-white/10 bg-black/45 p-4 space-y-2">
                    <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-400">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Fair-Play Rules</span>
                    </p>
                    <ul className="space-y-1.5 text-xs text-zinc-300">
                      <li>• Only authentic GPS activity screenshots or clear treadmill console photos are accepted.</li>
                      <li>• Manually typed/edited workouts without GPS or console evidence are excluded from podium rankings.</li>
                      <li>• All verified finishes are ranked transparently on the public leaderboard.</li>
                    </ul>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "delivery" && (
              <motion.div
                key="delivery"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="rounded-3xl border border-white/10 bg-[#101720]/90 p-5 sm:p-7"
              >
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      step: "Instant",
                      title: "Digital Race Bib Ready",
                      desc: "Immediately after UPI/card checkout, download your personalized bib with unique runner number from your Dashboard.",
                      icon: Award,
                      color: "text-sky-400 bg-sky-500/15 border-sky-500/30",
                    },
                    {
                      step: event.date,
                      title: "Complete Your Distance",
                      desc: "Run, walk, or cycle your registered distance anywhere in India on any day within the event window.",
                      icon: Timer,
                      color: "text-amber-400 bg-amber-500/15 border-amber-500/30",
                    },
                    {
                      step: "24–48 Hours",
                      title: "Proof Review & Certificate",
                      desc: "Upload your GPS screenshot on Dashboard. Once verified by our team, your QR E-Certificate unlocks immediately.",
                      icon: ShieldCheck,
                      color: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
                    },
                    {
                      step: "7–10 Days",
                      title: "Free Pan-India Courier",
                      desc: "Your physical medal kit is packed and shipped free via tracked courier (Delhivery / Shiprocket) with live tracking.",
                      icon: Truck,
                      color: "text-rose-400 bg-rose-500/15 border-rose-500/30",
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className="rounded-2xl border border-white/10 bg-black/40 p-4 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`flex h-9 w-9 items-center justify-center rounded-xl border ${item.color}`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[0.65rem] font-extrabold text-amber-300">
                              {item.step}
                            </span>
                          </div>
                          <h4 className="mt-3 text-sm font-extrabold text-white">
                            {item.title}
                          </h4>
                          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5 text-xs text-zinc-300">
                  <span>
                    Have a custom address question or bulk/club entry? Reach us directly or register in under 2 minutes.
                  </span>
                  <Link
                    href={appendAffiliateRef(`/register?event=${encodeURIComponent(event.slug)}`, affRef)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#e64833] to-[#ff5e3a] px-4 py-2 text-xs font-black text-white shadow-md hover:brightness-110 transition"
                  >
                    <span>Register Now</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
