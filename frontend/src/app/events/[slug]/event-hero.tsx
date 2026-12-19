"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { useEffect, useState } from "react";
import { getEventMedalImage, type PublicEvent } from "../../data/events";
import { Medal3DViewer } from "./medal";
import { trackFbEvent } from "../../../lib/meta-pixel";
import { appendAffiliateRef, useAffiliateCode } from "../../../lib/affiliate";

export function EventHero({ event, isPast }: { event: PublicEvent; isPast: boolean }) {
  // Extract available distances
  const rawDistances = event.distance.split(" / ").map((d) => d.trim()).filter(Boolean);
  const distances =
    rawDistances.length > 0
      ? rawDistances
      : ["1.6 km", "3.2 km", "5 km", "10 km", "21 km"];

  // Default selected distance (prefer 5 km)
  const defaultDist =
    distances.find((d) => d.toLowerCase().includes("5")) ?? distances[0];
  const [selectedDistance, setSelectedDistance] = useState(defaultDist);
  const [selectedActivity, setSelectedActivity] = useState<"running" | "walking" | "cycling">("running");

  // Price parsing
  const isFree = event.price.toLowerCase().includes("free");
  const cleanPrice = event.price.replace(/^Rs\.\s*/i, "").trim();
  const numericPrice = parseInt(cleanPrice.replace(/[^\d]/g, ""), 10) || 499;
  const priceDisplay = isFree ? "Free" : `₹${numericPrice}`;

  // Strikethrough compare-at price & savings
  const compareAtNumeric = event.compareAtPrice
    ? parseInt(event.compareAtPrice.replace(/[^\d]/g, ""), 10)
    : numericPrice > 0
      ? numericPrice === 499
        ? 549
        : numericPrice >= 300
          ? numericPrice + 100
          : numericPrice + 50
      : 549;
  const savings =
    compareAtNumeric > numericPrice ? compareAtNumeric - numericPrice : 50;

  // Urgency Countdown (Price goes up in 2d 23h 59m)
  const [urgencyTime, setUrgencyTime] = useState({ days: 2, hours: 23, minutes: 59 });

  useEffect(() => {
    function calculate() {
      if (event.endsAt) {
        const target = new Date(event.endsAt).getTime();
        const diff = Math.max(0, target - Date.now());
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const minutes = Math.floor((diff / (1000 * 60)) % 60);
        setUrgencyTime({
          days: Math.max(0, days),
          hours: Math.max(0, hours),
          minutes: Math.max(0, minutes),
        });
      } else {
        const now = new Date();
        const hours = 23 - (now.getHours() % 24);
        const minutes = 59 - (now.getMinutes() % 60);
        setUrgencyTime({ days: 2, hours, minutes });
      }
    }
    calculate();
    const interval = setInterval(calculate, 60000);
    return () => clearInterval(interval);
  }, [event.endsAt]);

  useEffect(() => {
    trackFbEvent("ViewContent", {
      content_name: event.name,
      content_category: event.distance,
      value: numericPrice,
      currency: "INR",
    });
  }, [event.name, event.distance, numericPrice]);

  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    setIsDesktop(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Determine event type
  const isFarmersDay =
    event.slug.includes("farmer") ||
    event.name.toLowerCase().includes("farmer");

  const isKineticRun =
    event.slug.includes("kinetic") ||
    event.name.toLowerCase().includes("kinetic");

  const isCancerAwareness =
    event.slug.includes("cancer") ||
    event.name.toLowerCase().includes("cancer");

  const isAirForce =
    event.slug.includes("air-force") ||
    event.name.toLowerCase().includes("air force") ||
    event.slug === "indian-air-force-day-2026" ||
    event.slug === "indian-air-force-day-virtual-challenge";

  const affRef = useAffiliateCode();

  const registerHref = appendAffiliateRef(
    `/register?event=${encodeURIComponent(
      event.slug
    )}&distance=${encodeURIComponent(selectedDistance)}&activity=${encodeURIComponent(selectedActivity)}`,
    affRef,
  );

  // Date eyebrow text
  const eyebrowDate = isFarmersDay
    ? (event.date ? event.date.toUpperCase() : "23–30 DECEMBER 2026")
    : isKineticRun
    ? (event.date ? event.date.toUpperCase() : "10–20 DECEMBER 2026")
    : isAirForce
      ? "25-30 OCTOBER 2026"
      : isCancerAwareness
        ? (event.date ? event.date.toUpperCase() : "7–17 NOVEMBER 2026")
        : event.date
          ? event.date.toUpperCase()
          : "UPCOMING CHALLENGE";

  // Medal image source - dynamically matches each event's authentic physical finisher medal
  const medalImageSrc = event.medalImageUrl || getEventMedalImage(event.slug);

  return (
    <section className="relative w-full overflow-hidden bg-black text-white isolate flex flex-col justify-center pt-20 pb-10 sm:pt-24 sm:pb-14 border-b border-white/10">
      {/* ─── Ambient Atmospheric Lighting ─── */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        {/* Soft golden spotlight directly centered on the medal on right */}
        <div className="absolute top-1/2 right-[10%] lg:right-[15%] -translate-y-1/2 -z-10 h-[380px] w-[380px] sm:h-[500px] sm:w-[500px] rounded-full bg-gradient-to-tr from-[#f59e0b]/20 via-[#b45309]/10 to-transparent blur-3xl" />
        {/* Top-left subtle ambient tone */}
        <div className="absolute top-1/4 left-1/4 -z-10 h-[300px] w-[300px] sm:h-[450px] sm:w-[450px] -translate-x-1/2 rounded-full bg-[#f59e0b]/5 blur-3xl" />
      </div>

      <div className="container-page relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 w-full my-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 xl:gap-14 items-start">

          {/* ══════════════════════════════════════════════════════
              LEFT COLUMN: HERO CONTENT & REGISTER ENGINE (7 cols)
             ══════════════════════════════════════════════════════ */}
          <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left">

            {/* Top Pill Eyebrow */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold backdrop-blur-md mb-3 sm:mb-4 shadow-sm ${
                isPast
                  ? "border border-rose-500/40 bg-rose-500/15 text-rose-300"
                  : "border border-amber-500/35 bg-[#12161a]"
              }`}
            >
              <span
                className={`flex h-2 w-2 rounded-full ${
                  isPast ? "bg-rose-500" : "bg-emerald-400 animate-pulse"
                }`}
              />
              <span
                className={`font-bold uppercase tracking-wider text-[0.68rem] sm:text-xs ${
                  isPast ? "text-rose-300" : "text-amber-400"
                }`}
              >
                {isPast
                  ? isKineticRun
                    ? "100% SLOTS BOOKED · REGISTRATIONS CLOSED"
                    : "REGISTRATIONS CLOSED · EVENT CONCLUDED"
                  : eyebrowDate}
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-300 font-bold uppercase tracking-wider text-[0.68rem] sm:text-xs">
                {isPast
                  ? isKineticRun
                    ? "SOLD OUT"
                    : "OFFICIAL CHALLENGE CONCLUDED"
                  : "RUN, WALK OR CYCLE"}
              </span>
            </motion.div>

            {/* Premium Athletic Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="font-display font-black tracking-tight uppercase leading-[1.05] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] mb-3"
            >
              {isFarmersDay ? (
                <div className="flex flex-col gap-1.5 sm:gap-2">
                  <div className="flex items-center justify-center lg:justify-start">
                    <span className="font-mono text-xs sm:text-sm font-extrabold tracking-[0.25em] uppercase text-emerald-400 whitespace-nowrap">
                      🌾 RUNNERUP PRESENTS · KISAN DIWAS EDITION
                    </span>
                  </div>
                  <span className="block text-3xl xs:text-4xl sm:text-5xl lg:text-[3.35rem] font-black uppercase tracking-tight leading-[1.02] drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]">
                    <span className="text-white">FARMERS DAY </span>
                    <span className="block sm:inline text-transparent bg-clip-text bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#34d399] drop-shadow-[0_4px_16px_rgba(250,204,21,0.35)]">
                      VIRTUAL CHALLENGE
                    </span>
                  </span>
                </div>
              ) : isKineticRun ? (
                <div className="flex flex-col gap-1.5 sm:gap-2">
                  <div className="flex items-center justify-center lg:justify-start">
                    <span className="font-mono text-xs sm:text-sm font-extrabold tracking-[0.25em] uppercase text-amber-400 whitespace-nowrap">
                      ⚡ RUNNERUP PRESENTS
                    </span>
                  </div>
                  <span className="block text-3xl xs:text-4xl sm:text-5xl lg:text-[3.35rem] font-black uppercase tracking-tight leading-[1.02] drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]">
                    <span className="text-white">KINETIC RUN </span>
                    <span className="block sm:inline text-transparent bg-clip-text bg-gradient-to-r from-[#ff4b26] via-[#ff7844] to-[#facc15] drop-shadow-[0_4px_16px_rgba(255,75,38,0.35)]">
                      VIRTUAL CHALLENGE
                    </span>
                  </span>
                </div>
              ) : isAirForce ? (
                <>
                  <span className="block text-2xl xs:text-3xl sm:text-4xl md:text-5xl lg:text-[3rem] text-white">INDIAN AIR FORCE DAY</span>
                  <span className="block text-2xl xs:text-3xl sm:text-4xl md:text-5xl lg:text-[3rem] text-transparent bg-clip-text bg-gradient-to-r from-[#ff4b26] via-[#ff7844] to-[#facc15]">
                    VIRTUAL CHALLENGE 2026
                  </span>
                </>
              ) : isCancerAwareness ? (
                <div className="flex flex-col gap-1 sm:gap-1.5">
                  <span className="font-mono text-xs sm:text-sm font-bold tracking-[0.25em] uppercase text-purple-400">
                    NATIONAL EDITION · OFFICIAL VIRTUAL RUN
                  </span>
                  <span className="block text-2xl xs:text-3xl sm:text-4xl md:text-5xl lg:text-[3.25rem] font-black uppercase tracking-tight leading-[0.98] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]">
                    CANCER AWARENESS
                  </span>
                  <span className="block text-xl xs:text-2xl sm:text-3xl md:text-4xl lg:text-[2.75rem] font-black uppercase tracking-tight leading-[1] text-transparent bg-clip-text bg-gradient-to-r from-[#ff4b26] via-[#ff7844] to-[#facc15] drop-shadow-[0_4px_16px_rgba(255,75,38,0.35)]">
                    VIRTUAL CHALLENGE 2026
                  </span>
                </div>
              ) : (
                <>
                  <span className="block text-2xl xs:text-3xl sm:text-4xl md:text-5xl lg:text-[3rem] text-white">{event.name}</span>
                  <span className="block text-2xl xs:text-3xl sm:text-4xl md:text-5xl lg:text-[3rem] text-transparent bg-clip-text bg-gradient-to-r from-[#ff4b26] via-[#ff7844] to-[#facc15]">
                    VIRTUAL CHALLENGE
                  </span>
                </>
              )}
            </motion.h1>

            {/* Inspiring Subtitle */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-1 max-w-xl text-xs sm:text-sm lg:text-[0.95rem] text-zinc-300 font-medium leading-relaxed space-y-2.5 mb-2 sm:mb-4"
            >
              {isFarmersDay ? (
                <>
                  <p className="text-zinc-200 font-semibold leading-relaxed text-sm sm:text-base">
                    Honor India&rsquo;s farmers with every kilometre between <strong>23–30 December 2026</strong>. Run, walk, or cycle anywhere across India, celebrate the hands that feed us, and earn your limited-edition 3D sculpted Farmers Day Finisher Medal.
                  </p>
                  <p className="text-emerald-400 font-black tracking-wide text-xs sm:text-sm uppercase">
                    Respect the Hands That Feed Us · Live Long Farmers 🌾
                  </p>
                </>
              ) : isKineticRun ? (
                <p className="text-zinc-200 font-semibold leading-relaxed text-sm sm:text-base">
                  Turn your energy into unstoppable momentum. Challenge your limits across India, conquer your distance, and claim your exclusive 3D sculpted Kinetic Finisher Medal.
                </p>
              ) : isAirForce ? (
                <>
                  <p className="text-zinc-200 font-semibold leading-relaxed">
                    Run with courage, rise with pride, and salute the heroes who guard our skies. Every kilometre is a tribute to their bravery and dedication.
                  </p>
                  <p className="text-[#f59e0b] font-black tracking-wide text-sm sm:text-base">
                    Run for Glory. Run for India. Jai Hind! 🇮🇳
                  </p>
                </>
              ) : isCancerAwareness ? (
                <p className="text-zinc-200 font-medium leading-relaxed text-sm sm:text-base">
                  Honoring brave fighters, celebrating survivors, and remembering loved ones. Run, walk, or cycle anywhere across India at your own pace to bring hope.
                </p>
              ) : (
                <p className="text-zinc-400 font-normal">
                  {event.description ||
                    "Pick a distance, finish it on your schedule anywhere in India, and an authentic heavy metal finisher medal reaches your door."}
                </p>
              )}
            </motion.div>

            {/* ── MOBILE-FIRST 3D MEDAL FLIP SHOWCASE (Space-optimized so Category & Register are immediately in view) ── */}
            {!isDesktop && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.22 }}
                className="lg:hidden my-2.5 sm:my-4 w-full flex flex-col items-center justify-center relative"
              >
                <Medal3DViewer slug={event.slug} eventName={event.name} size="mobile" isPast={isPast} />
              </motion.div>
            )}

            {/* 100% Slots Booked & Next Event Callout (for closed Kinetic Run) */}
            {isPast && isKineticRun && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.24 }}
                className="mt-4 w-full max-w-xl rounded-2xl border border-rose-500/35 bg-gradient-to-b from-rose-950/40 via-[#141118]/90 to-[#0d1915]/90 p-4 sm:p-5 text-left shadow-xl"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-black uppercase tracking-wider">
                  <span className="text-rose-300">🔒 Registration Closed · Sold Out</span>
                  <span className="rounded-full bg-rose-500/20 border border-rose-500/40 px-2.5 py-0.5 text-[0.68rem] text-rose-200 font-mono">
                    100% Slots Booked
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-black/50 border border-rose-500/30 p-0.5">
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-rose-600 via-[#ff4b26] to-amber-500" />
                </div>
                <p className="mt-3 text-xs sm:text-sm text-zinc-200 leading-relaxed">
                  All slots for <strong className="text-white">Kinetic Run Virtual Challenge 2026</strong> are{" "}
                  <strong className="text-rose-300">100% booked</strong>. Don&apos;t miss our next live challenge:{" "}
                  <strong className="text-emerald-300">Farmers Day Virtual Challenge 2026</strong> (23–30 Dec 2026).
                </p>
              </motion.div>
            )}

            {/* Unified Race Configuration Console: Activity Mode & Target KM (Only for Active Events) */}
            {!isPast && (
              <>
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.25 }}
                  className="mt-3.5 sm:mt-5 w-full max-w-xl rounded-2xl border border-white/15 bg-gradient-to-b from-[#121820]/90 to-[#0a0f14]/90 p-3.5 sm:p-5 backdrop-blur-xl shadow-2xl flex flex-col gap-3.5 text-left"
                >
                  {/* Category 1: Mode (Run / Walk / Cycle) */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                      1. Activity Mode:
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/60 border border-white/10 shrink-0">
                      {[
                        { key: "running", label: "Run", icon: "🏃" },
                        { key: "walking", label: "Walk", icon: "🚶" },
                        { key: "cycling", label: "Cycle", icon: "🚴" },
                      ].map(({ key, label, icon }) => {
                        const active = selectedActivity === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setSelectedActivity(key as any)}
                            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                              active
                                ? "bg-gradient-to-r from-[#ff4b26] to-[#ff7844] text-white shadow-md scale-[1.02]"
                                : "text-zinc-400 hover:text-white"
                            }`}
                          >
                            <span>{icon}</span>
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Category 2: Target KM Distance (Placed Directly Under Mode) */}
                  <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                        2. Target Distance:
                      </span>
                      <span className="text-[11px] font-semibold text-zinc-400">
                        Selected: <strong className="text-white font-mono">{selectedDistance}</strong> ({selectedActivity})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {distances.map((dist) => {
                        const isSelected = selectedDistance === dist;
                        const isPopular = dist.includes("5");
                        return (
                          <button
                            key={dist}
                            type="button"
                            onClick={() => setSelectedDistance(dist)}
                            className={`relative px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${
                              isSelected
                                ? "bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 text-black shadow-lg shadow-amber-500/30 scale-[1.03] border border-amber-300"
                                : "bg-black/60 hover:bg-white/10 text-zinc-300 hover:text-white border border-white/10 hover:border-zinc-500 active:scale-95"
                            }`}
                          >
                            <span>{dist}</span>
                            {isPopular && (
                              <span
                                className={`text-[0.55rem] px-1.5 py-0.2 rounded-full font-black uppercase ${
                                  isSelected
                                    ? "bg-black/25 text-black"
                                    : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                }`}
                              >
                                Popular
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>

                {/* Pricing Callout Block */}
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                  className="mt-6 flex flex-col items-center lg:items-start w-full"
                >
                  <div className="flex items-baseline justify-center lg:justify-start gap-3 w-full">
                    <span className="font-display font-black text-3xl sm:text-4xl lg:text-[2.6rem] text-white tracking-tight">
                      {priceDisplay}
                    </span>
                    {compareAtNumeric && (
                      <span className="text-base sm:text-lg text-zinc-500 line-through font-semibold">
                        ₹{compareAtNumeric}
                      </span>
                    )}
                    <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-3 py-1 text-xs font-black text-emerald-300">
                      3D Die-Cast Metal Medal Included
                    </span>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-zinc-400 font-normal text-center lg:text-left">
                    {isFarmersDay
                      ? "Solid Metal Medal, Custom Keychain, Fridge Magnet, Digital Bib, QR Certificate & delivery across India included."
                      : "Solid Metal Medal, Digital Race Bib, QR Certificate & delivery across India included."}
                  </p>
                </motion.div>
              </>
            )}

            {/* CTA Row */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.35 }}
              className="mt-6 w-full flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5"
            >
              {!isPast ? (
                <>
                  <Link
                    href={registerHref}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#e64833] via-[#ff5e3a] to-[#d63b25] hover:brightness-110 text-white font-black text-sm sm:text-base px-8 py-3.5 sm:py-4 shadow-[0_0_30px_rgba(230,72,51,0.6)] active:scale-95 transition-all duration-200 cursor-pointer border border-amber-300/40"
                  >
                    <span>CLAIM MEDAL · Register for {priceDisplay}</span>
                    <ArrowRight className="h-4 w-4 stroke-[3]" />
                  </Link>

                  <div className="inline-flex items-center gap-2 text-xs sm:text-sm bg-white/5 border border-white/10 rounded-full px-3.5 py-1.5 backdrop-blur-md">
                    <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                    <span className="text-zinc-400 font-medium">Price goes up in</span>
                    <span className="text-white font-bold tracking-tight">
                      {urgencyTime.days}d {urgencyTime.hours}h {urgencyTime.minutes}m
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-3 w-full">
                  <Link
                    href={`/leaderboard?event=${encodeURIComponent(event.slug)}`}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm sm:text-base px-8 py-3.5 shadow-lg shadow-amber-500/20 active:scale-95 transition-all cursor-pointer"
                  >
                    <span>View Official Leaderboard & Standings 🏆</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/events/farmers-day-virtual-challenge-2026"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 hover:brightness-110 text-white font-black text-sm sm:text-base px-8 py-3.5 shadow-lg shadow-emerald-600/30 active:scale-95 transition-all cursor-pointer"
                  >
                    <span>Join Next Event: Farmers Day 🌾</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </motion.div>

            {/* Shortcut Link */}
            {isPast ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="mt-3 text-xs sm:text-sm text-zinc-400"
              >
                <span>Participant looking for your certificate or medal tracking? </span>
                <Link
                  href="/dashboard"
                  className="font-bold text-[#f59e0b] hover:text-amber-300 underline underline-offset-4 transition-colors"
                >
                  Go to Athlete Dashboard →
                </Link>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="mt-3 text-xs sm:text-sm text-zinc-400"
              >
                <span>Already registered? </span>
                <Link
                  href="/dashboard"
                  className="font-bold text-[#f59e0b] hover:text-amber-300 underline underline-offset-4 transition-colors"
                >
                  Upload your GPS proof on Dashboard →
                </Link>
              </motion.div>
            )}

            {/* Trust Checklist */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.45 }}
              className="mt-6 pt-5 border-t border-white/10 w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-semibold text-zinc-300"
            >
              <div className="flex items-center justify-center lg:justify-start gap-1.5 bg-white/5 rounded-xl py-2 px-2.5 border border-white/5">
                <Check className="h-3.5 w-3.5 text-amber-400 shrink-0 stroke-[2.5]" />
                <span className="text-[0.7rem] sm:text-xs">100% Solid Metal Medal</span>
              </div>
              <div className="flex items-center justify-center lg:justify-start gap-1.5 bg-white/5 rounded-xl py-2 px-2.5 border border-white/5">
                <Check className="h-3.5 w-3.5 text-cyan-400 shrink-0 stroke-[2.5]" />
                <span className="text-[0.7rem] sm:text-xs">
                  {isFarmersDay ? "Keychain & Magnet" : "Digital Race Bib"}
                </span>
              </div>
              <div className="flex items-center justify-center lg:justify-start gap-1.5 bg-white/5 rounded-xl py-2 px-2.5 border border-white/5">
                <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0 stroke-[2.5]" />
                <span className="text-[0.7rem] sm:text-xs">Free Pan-India Delivery</span>
              </div>
              <div className="flex items-center justify-center lg:justify-start gap-1.5 bg-white/5 rounded-xl py-2 px-2.5 border border-white/5">
                <Check className="h-3.5 w-3.5 text-sky-400 shrink-0 stroke-[2.5]" />
                <span className="text-[0.7rem] sm:text-xs">Strava, NRC, Garmin</span>
              </div>
            </motion.div>

          </div>

          {/* ══════════════════════════════════════════════════════
              RIGHT COLUMN: INTERACTIVE 3D MEDAL PREVIEW (Desktop)
             ══════════════════════════════════════════════════════ */}
          <div className="hidden lg:flex lg:col-span-5 w-full items-center justify-center lg:sticky lg:top-28 self-start pt-2">
            {isDesktop && (
              <Medal3DViewer slug={event.slug} eventName={event.name} size="desktop" isPast={isPast} />
            )}
          </div>

        </div>
      </div>
    </section>
  );
}
