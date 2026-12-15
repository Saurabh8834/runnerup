"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  RotateCw,
  Sparkles,
  Maximize2,
  X,
  ShieldCheck,
  Award,
  Flame,
  CheckCircle2,
} from "lucide-react";
import { getEventMedalImages, allPublicEvents } from "../../data/events";

interface Medal3DViewerProps {
  slug: string;
  eventName?: string;
  size?: "mobile" | "desktop" | "rewards" | "compact";
  className?: string;
  autoRotateInterval?: number; // optional auto-flip interval in ms (0 = disabled)
  showBadges?: boolean;
  isPast?: boolean;
}

export function Medal3DViewer({
  slug,
  eventName = "Indian Air Force Day Virtual Challenge",
  size = "desktop",
  className = "",
  showBadges = true,
  isPast,
}: Medal3DViewerProps) {
  const images = getEventMedalImages(slug);
  const [frontImg, setFrontImg] = useState(images.front);
  const [backImg, setBackImg] = useState(images.back);
  const [activeFace, setActiveFace] = useState<"front" | "back">("front");
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, glareX: 50, glareY: 50 });
  const [isHovered, setIsHovered] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const isFarmersDay =
    slug.includes("farmer") ||
    eventName.toLowerCase().includes("farmer");

  const isKineticRun =
    slug.includes("kinetic") ||
    eventName.toLowerCase().includes("kinetic");

  const isCancerAwareness =
    slug.includes("cancer") ||
    eventName.toLowerCase().includes("cancer");

  const isAirForce =
    slug.includes("air-force") ||
    slug.includes("airforce") ||
    slug === "iaf-2026" ||
    slug === "indian-air-force-day-2026" ||
    slug === "indian-air-force-day-virtual-challenge";

  const isPastEvent =
    isPast !== undefined
      ? isPast
      : (allPublicEvents.find((e) => e.slug === slug)?.status === "past" || (!isAirForce && !isCancerAwareness && !isKineticRun && !isFarmersDay));

  useEffect(() => {
    setFrontImg(images.front);
    setBackImg(images.back);
  }, [images.front, images.back]);

  const handleFrontError = useCallback(() => {
    if (isFarmersDay) {
      setFrontImg("/images/farmers-day-medal-front.png");
    } else if (isKineticRun) {
      setFrontImg("/images/kinetic-run-medal-front.png?v=2");
    } else if (isCancerAwareness) {
      setFrontImg("/images/cancer-awareness-medal-front.png");
    } else if (isAirForce) {
      setFrontImg("/images/iaf-medal-front.png");
    } else if (frontImg && frontImg.endsWith(".webp")) {
      setFrontImg(frontImg.replace(".webp", ".png"));
    }
  }, [isFarmersDay, isKineticRun, isCancerAwareness, isAirForce, frontImg]);

  const handleBackError = useCallback(() => {
    if (isFarmersDay) {
      setBackImg("/images/farmers-day-medal-back.png");
    } else if (isKineticRun) {
      setBackImg("/images/kinetic-run-medal-back.png?v=2");
    } else if (isCancerAwareness) {
      setBackImg("/images/cancer-awareness-medal-back.png");
    } else if (isAirForce) {
      setBackImg("/images/iaf-medal-back.png");
    } else if (backImg && backImg.endsWith(".webp")) {
      setBackImg(backImg.replace(".webp", ".png"));
    }
  }, [isFarmersDay, isKineticRun, isCancerAwareness, isAirForce, backImg]);

  // Preload images once per session to prevent repeated decodes
  useEffect(() => {
    if (typeof window !== "undefined") {
      const preload = (src: string) => {
        if (!src) return;
        const w = window as unknown as { _ruPreloaded?: Set<string> };
        if (!w._ruPreloaded) w._ruPreloaded = new Set();
        if (w._ruPreloaded.has(src)) return;
        w._ruPreloaded.add(src);
        const img = new Image();
        img.src = src;
      };
      preload(images.front);
      if (!isPastEvent && images.back && images.back !== images.front) {
        preload(images.back);
      }
    }
  }, [images.front, images.back, isPastEvent]);

  const toggleFace = useCallback(() => {
    setHasInteracted(true);
    setActiveFace((prev) => (prev === "front" ? "back" : "front"));
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!cardRef.current || size === "mobile") return;
      const rect = cardRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      // Subtle tilt limits (-9 to +9 deg)
      const ry = ((x - centerX) / centerX) * 8;
      const rx = -((y - centerY) / centerY) * 8;

      const glareX = (x / rect.width) * 100;
      const glareY = (y / rect.height) * 100;

      setTilt({ rx, ry, glareX, glareY });
    },
    [size]
  );

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    setTilt({ rx: 0, ry: 0, glareX: 50, glareY: 50 });
  }, []);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
  }, []);

  // Keyboard accessibility
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleFace();
    }
  };

  const isBack = activeFace === "back";

  // Size specific dimensions & styling (Mobile enlarged for razor-sharp clarity)
  const sizeConfig = {
    mobile: {
      maxH: "max-h-[380px] xs:max-h-[420px] sm:max-h-[460px]",
      containerMaxW: "max-w-[340px] xs:max-w-[380px] sm:max-w-[420px]",
      haloSize: "h-[340px] w-[340px] sm:h-[400px] sm:w-[400px]",
    },
    desktop: {
      maxH: "max-h-[420px] lg:max-h-[460px] xl:max-h-[500px]",
      containerMaxW: "max-w-[340px] sm:max-w-[380px] lg:max-w-[420px] xl:max-w-[460px]",
      haloSize: "h-[380px] w-[380px] lg:h-[440px] lg:w-[440px]",
    },
    rewards: {
      maxH: "max-h-[340px] sm:max-h-[400px]",
      containerMaxW: "max-w-[280px] sm:max-w-[330px]",
      haloSize: "h-[300px] w-[300px] sm:h-[340px] sm:w-[340px]",
    },
    compact: {
      maxH: "max-h-[240px]",
      containerMaxW: "max-w-[220px]",
      haloSize: "h-[200px] w-[200px]",
    },
  }[size];

  // Specific detail highlights for IAF medal
  const frontFeatures = [
    { label: "High-Relief Su-30MKI Jet", icon: Sparkles },
    { label: "Solid Antique Bronze Alloy", icon: ShieldCheck },
    { label: "Himalayan Runway Base", icon: Award },
  ];

  const backFeatures = [
    { label: "Ashoka Lion National Capital", icon: ShieldCheck },
    { label: 'IAF Motto: "नभः स्पृशं दीप्तम्"', icon: Flame },
    { label: '"Always Above Always Beyond"', icon: Award },
  ];

  const cancerFrontFeatures = [
    { label: "Tree of Life Motif", icon: Sparkles },
    { label: "Solid Metal Die-Cast", icon: ShieldCheck },
    { label: "Satin Ribbon", icon: Award },
  ];

  const cancerBackFeatures = [
    { label: "Fighter's Creed Inscription", icon: ShieldCheck },
    { label: '"Hope · Courage · Strength"', icon: Flame },
    { label: "Deep-Relief Crest", icon: Award },
  ];

  const kineticFrontFeatures = [
    { label: "High-Relief Sprint Runner", icon: Sparkles },
    { label: "Sculpted Wing & Shoe Sole", icon: Award },
    { label: "Solid Antique Bronze Metal", icon: ShieldCheck },
  ];

  const kineticBackFeatures = [
    { label: '"Challenge Your Limits" Arch', icon: ShieldCheck },
    { label: "Finisher & Legend Rings", icon: Flame },
    { label: "GPS Verified Athlete Badge", icon: Award },
  ];

  const farmersFrontFeatures = [
    { label: "3D Tractor & Golden Wheat Relief", icon: Sparkles },
    { label: '"Respect the Hands That Feed Us"', icon: Award },
    { label: "Green RunnerUp™ Satin Ribbon", icon: ShieldCheck },
  ];

  const farmersBackFeatures = [
    { label: "All-India Farmers & Crops Crest", icon: ShieldCheck },
    { label: '"We Run Today For A Better Tomorrow"', icon: Flame },
    { label: '"Live Long Farmers" Engraving', icon: Award },
  ];

  const activeFeatures = isFarmersDay
    ? (isBack ? farmersBackFeatures : farmersFrontFeatures)
    : isKineticRun
      ? (isBack ? kineticBackFeatures : kineticFrontFeatures)
      : isCancerAwareness
        ? (isBack ? cancerBackFeatures : cancerFrontFeatures)
        : (isBack ? backFeatures : frontFeatures);

  // ════════ PAST EVENT CLEAN STATIC SHOWCASE (Zero Cloudinary, Zero Flip / 360) ════════
  if (isPastEvent) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center select-none ${className}`}
      >
        {/* ── Ambient Radial Atmosphere Halo Behind Medal ── */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none -z-10">
          <div
            className={`${sizeConfig.haloSize} rounded-full bg-gradient-to-tr from-[#f59e0b]/20 via-[#e64833]/15 to-[#874f41]/10 blur-2xl transition-all duration-700 ${
              isHovered ? "scale-110 opacity-100" : "scale-100 opacity-80"
            }`}
          />
        </div>

        {/* ── Static Medal Container with 3D Depth & Specular Sheen ── */}
        <div
          ref={cardRef}
          onMouseMove={handleMouseMove}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`relative w-full ${sizeConfig.containerMaxW} flex items-center justify-center group`}
          style={{
            transform: `perspective(1000px) rotateX(${tilt.rx * 0.4}deg) rotateY(${tilt.ry * 0.4}deg)`,
            transition: isHovered ? "transform 0.1s ease-out" : "transform 0.4s ease-out",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={frontImg}
            alt={`${eventName} - Official Finisher Medal`}
            fetchPriority="high"
            decoding="async"
            onError={handleFrontError}
            className={`w-full h-auto ${sizeConfig.maxH} object-contain select-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)] filter brightness-105 contrast-[1.03] transition-transform duration-300 group-hover:scale-105`}
          />
          {/* Hardware-safe ground shadow */}
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3/4 h-5 bg-black/60 rounded-full blur-md pointer-events-none -z-10" />

          {/* Dynamic Metallic Specular Glare Overlay */}
          <div
            className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-35 transition-opacity duration-300 mix-blend-overlay"
            style={{
              background: `radial-gradient(circle 220px at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.7) 0%, rgba(245,158,11,0.2) 40%, transparent 70%)`,
            }}
          />
        </div>

        {/* ── Medal Label Descriptor ── */}
        <div className="mt-3.5 text-center max-w-sm px-2">
          <p className="text-[0.75rem] sm:text-xs font-semibold text-zinc-300 leading-snug">
            <span className="text-amber-400 font-bold">Official Finisher Medal: </span>
            Heavyweight Die-Cast Metal with Custom Event Ribbon
          </p>
        </div>

        {/* ── Micro Feature Badges Under Medal (Responsive Wrapping) ── */}
        {showBadges && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-lg px-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[0.65rem] sm:text-[0.7rem] font-medium text-zinc-300 backdrop-blur-md transition-colors hover:border-amber-400/30 hover:text-amber-300">
              <Award className="h-3 w-3 text-amber-400 shrink-0" />
              <span>Authentic Finisher Medal</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[0.65rem] sm:text-[0.7rem] font-medium text-zinc-300 backdrop-blur-md transition-colors hover:border-amber-400/30 hover:text-amber-300">
              <ShieldCheck className="h-3 w-3 text-amber-400 shrink-0" />
              <span>Solid Metal Die-Cast</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[0.65rem] sm:text-[0.7rem] font-medium text-zinc-300 backdrop-blur-md transition-colors hover:border-amber-400/30 hover:text-amber-300">
              <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
              <span>Verified Finish</span>
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div
        className={`relative flex flex-col items-center justify-center select-none ${className}`}
        style={{ perspective: 1400 }}
      >
        {/* ── Ambient Radial Atmosphere Halo Behind Medal ── */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none -z-10">
          <div
            className={`${sizeConfig.haloSize} rounded-full bg-gradient-to-tr from-[#f59e0b]/25 via-[#e64833]/15 to-[#874f41]/10 blur-2xl transition-all duration-700 ${
              isHovered ? "scale-110 opacity-100" : "scale-100 opacity-80"
            }`}
          />
        </div>

        {/* ── 3D Rotatable Medal Card Container ── */}
        <div
          ref={cardRef}
          role="button"
          tabIndex={0}
          aria-label={`Interactive 3D Medal. Currently showing ${activeFace} view. Tap to flip.`}
          onClick={toggleFace}
          onKeyDown={handleKeyDown}
          onMouseMove={handleMouseMove}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`relative w-full ${sizeConfig.containerMaxW} cursor-pointer group focus:outline-none`}
          style={{
            transformStyle: "preserve-3d",
            perspective: 1200,
          }}
        >
          {/* Framer Motion 3D Rotator */}
          <motion.div
            animate={{
              rotateY: isBack ? 180 + tilt.ry : tilt.ry,
              rotateX: tilt.rx,
              scale: isHovered ? 1.02 : 1,
            }}
            transition={{
              rotateY: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
              rotateX: { duration: 0.15, ease: "easeOut" },
              scale: { duration: 0.25 },
            }}
            style={{
              transformStyle: "preserve-3d",
              willChange: "transform",
            }}
            className="relative w-full flex items-center justify-center"
          >
            {/* ════════ FRONT FACE ════════ */}
            <div
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(0deg)",
              }}
              className="relative w-full flex items-center justify-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={frontImg}
                alt={`${eventName} - Front Official Medal`}
                fetchPriority="high"
                decoding="async"
                onError={handleFrontError}
                className={`w-full h-auto ${sizeConfig.maxH} object-contain select-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.68)] filter brightness-105 contrast-[1.03] transition-all`}
              />
              {/* Ground Shadow */}
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3/4 h-5 bg-black/60 rounded-full blur-md pointer-events-none -z-10" />

              {/* Dynamic Metallic Specular Glare Overlay */}
              <div
                className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-40 transition-opacity duration-300 mix-blend-overlay"
                style={{
                  background: `radial-gradient(circle 220px at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.7) 0%, rgba(245,158,11,0.2) 40%, transparent 70%)`,
                }}
              />
            </div>

            {/* ════════ BACK FACE ════════ */}
            <div
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
              }}
              className="w-full h-full flex items-center justify-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={backImg}
                alt={`${eventName} - Back Crest Official Medal`}
                loading="lazy"
                decoding="async"
                onError={handleBackError}
                className={`w-full h-auto ${sizeConfig.maxH} object-contain select-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.68)] filter brightness-105 contrast-[1.03] transition-all`}
              />
              {/* Ground Shadow */}
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3/4 h-5 bg-black/60 rounded-full blur-md pointer-events-none -z-10" />

              {/* Dynamic Metallic Specular Glare Overlay on Back */}
              <div
                className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-40 transition-opacity duration-300 mix-blend-overlay"
                style={{
                  background: `radial-gradient(circle 220px at ${100 - tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.7) 0%, rgba(245,158,11,0.2) 40%, transparent 70%)`,
                }}
              />
            </div>
          </motion.div>

        </div>

        {/* ── Single Clean View Switcher (Docked Below Medal - ZERO Ribbon Overlap) ── */}
        <div className="mt-5 z-20 flex items-center justify-center gap-1.5 rounded-full border border-white/20 bg-black/85 p-1 backdrop-blur-xl shadow-xl">
          <button
            type="button"
            onClick={() => {
              setHasInteracted(true);
              setActiveFace("front");
            }}
            className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              !isBack
                ? "bg-gradient-to-r from-[#ff4b26] to-[#ff7844] text-white shadow-md scale-[1.02]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <span>🥇 Front View</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setHasInteracted(true);
              setActiveFace("back");
            }}
            className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              isBack
                ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md scale-[1.02]"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <span>🛡️ Back View</span>
          </button>

          <button
            type="button"
            onClick={() => setIsZoomOpen(true)}
            title="Inspect 100% fine 4K detail"
            className="flex items-center justify-center h-7 w-7 rounded-full text-slate-400 hover:text-amber-300 hover:bg-white/10 transition-colors ml-0.5 cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* ── Active Face Descriptor Caption (Stable height - zero layout jump) ── */}
        <div className="mt-3 text-center max-w-sm px-2 h-11 min-h-[44px] flex items-center justify-center overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeFace}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full text-center"
            >
              <p className="text-[0.78rem] sm:text-xs font-semibold text-zinc-300 leading-snug line-clamp-2">
                {isFarmersDay ? (
                  isBack ? (
                    <>
                      <span className="text-amber-400 font-bold">Reverse Face: </span>
                      All-India Farmers Unity Crest, &ldquo;We Run Today For A Better Tomorrow&rdquo; &amp;{" "}
                      <span className="text-emerald-300 italic font-normal">&ldquo;Live Long Farmers&rdquo;</span>
                    </>
                  ) : (
                    <>
                      <span className="text-emerald-400 font-bold">Front Face: </span>
                      3D Farmer &amp; Tractor Relief, Golden Wheat Wreath &amp;{" "}
                      <span className="text-amber-200 italic font-normal">&ldquo;Respect the Hands That Feed Us&rdquo;</span>
                    </>
                  )
                ) : isKineticRun ? (
                  isBack ? (
                    <>
                      <span className="text-amber-400 font-bold">Reverse Face: </span>
                      &ldquo;Challenge Your Limits&rdquo; Arch &amp;{" "}
                      <span className="text-amber-200 italic font-normal">&ldquo;Congratulations Finisher! GPS Verified Athlete&rdquo;</span>
                    </>
                  ) : (
                    <>
                      <span className="text-orange-400 font-bold">Front Face: </span>
                      Sculpted Sprint Runner, Aerodynamic Wings &amp; Antique Bronze Relief
                    </>
                  )
                ) : isCancerAwareness ? (
                  isBack ? (
                    <>
                      <span className="text-purple-400 font-bold">Reverse Face: </span>
                      The Fighter&apos;s Creed &amp;{" "}
                      <span className="text-amber-200 italic font-normal">&ldquo;Hope · Courage · Strength&rdquo;</span>
                    </>
                  ) : (
                    <>
                      <span className="text-orange-400 font-bold">Front Face: </span>
                      Heavyweight 3D Die-Cast Metal Medal · Handcrafted Antique Bronze Finish
                    </>
                  )
                ) : isBack ? (
                  <>
                    <span className="text-amber-400 font-bold">Reverse Face: </span>
                    Ashoka Lion Crest &amp; IAF Motto{" "}
                    <span className="text-amber-200 italic font-normal">&ldquo;नभः स्पृशं दीप्तम्&rdquo;</span>
                  </>
                ) : (
                  <>
                    <span className="text-amber-400 font-bold">Front Face: </span>
                    High-Relief Su-30MKI Fighter Jet, Himalayan Runway &amp; IAF Roundel
                  </>
                )}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* ── Micro Feature Badges Under Medal (2 in a single line on mobile to minimize vertical scroll) ── */}
        {showBadges && (
          <div className="mt-2.5 w-full max-w-md px-1 grid grid-cols-2 sm:grid-cols-3 gap-1.5 sm:gap-2">
            {activeFeatures.slice(0, 2).map(({ label, icon: Icon }) => (
              <div
                key={label}
                className="w-full h-7.5 sm:h-9 flex items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 text-[0.68rem] sm:text-xs font-semibold text-zinc-300 backdrop-blur-md transition-colors hover:border-amber-400/30 hover:text-amber-300 text-center"
              >
                <Icon className="h-3 w-3 text-amber-400 shrink-0" />
                <span className="truncate">{label}</span>
              </div>
            ))}
            {activeFeatures[2] && (
              <div className="hidden sm:flex w-full h-9 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 text-xs font-semibold text-zinc-300 backdrop-blur-md transition-colors hover:border-amber-400/30 hover:text-amber-300 text-center">
                {(() => {
                  const Icon = activeFeatures[2].icon;
                  return (
                    <>
                      <Icon className="h-3 w-3 text-amber-400 shrink-0" />
                      <span className="truncate">{activeFeatures[2].label}</span>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── High-Resolution Inspection Zoom Modal ── */}
      <AnimatePresence>
        {isZoomOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
            onClick={() => setIsZoomOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-lg w-full rounded-3xl border border-amber-500/30 bg-[#0e1318] p-6 shadow-2xl flex flex-col items-center"
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={() => setIsZoomOpen(false)}
                className="absolute top-4 right-4 h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close zoomed preview"
              >
                <X className="h-5 w-5" />
              </button>

              {/* Header */}
              <div className="text-center mb-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  100% Authentic Finisher Medal
                </span>
                <h3 className="font-display font-black text-lg text-white mt-0.5">
                  {eventName}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  {isFarmersDay
                    ? "Solid die-cast gold-bronze alloy · Green RunnerUp™ satin ribbon"
                    : "Full die-cast heavy antique bronze alloy · Ribbon with custom print"}
                </p>
              </div>

              {/* Large Zoomed Image */}
              <div
                className="relative w-full aspect-[2/3] max-h-[460px] flex items-center justify-center cursor-pointer group"
                onClick={toggleFace}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={isBack ? backImg : frontImg}
                  alt={isBack ? "Back Crest View" : "Front View"}
                  onError={isBack ? handleBackError : handleFrontError}
                  className="w-full h-full object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.95)]"
                />
              </div>

              {/* Switch Buttons Inside Modal */}
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveFace("front")}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    !isBack
                      ? "bg-amber-500 text-black shadow-md shadow-amber-500/30"
                      : "bg-white/10 text-zinc-300 hover:text-white"
                  }`}
                >
                  {isFarmersDay
                    ? "🥇 Front Face (Farmer & Tractor)"
                    : isKineticRun
                      ? "🥇 Front Face (Sprint Runner)"
                      : isCancerAwareness
                        ? "🥇 Front Face (Tree of Life)"
                        : "🥇 Front Face (Jet Relief)"}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFace("back")}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    isBack
                      ? "bg-amber-500 text-black shadow-md shadow-amber-500/30"
                      : "bg-white/10 text-zinc-300 hover:text-white"
                  }`}
                >
                  {isFarmersDay
                    ? "🛡️ Back Crest (Live Long Farmers)"
                    : isKineticRun
                      ? "🛡️ Back Crest (Challenge Limits)"
                      : isCancerAwareness
                        ? "🛡️ Back Crest (Fighter's Creed)"
                        : "🛡️ Back Crest (Ashoka Lion)"}
                </button>
              </div>

              {/* Guarantees */}
              <div className="mt-5 w-full pt-4 border-t border-white/10 flex items-center justify-around text-[0.72rem] text-zinc-400">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  Heavyweight Metal
                </span>
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  Free Doorstep Delivery
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// Backwards-compatible legacy SVG fallback for any existing references
export function Medal3D({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 170" className={className} aria-hidden="true" role="img">
      <defs>
        <linearGradient id="gold-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbe9d0" />
          <stop offset="0.55" stopColor="#874f41" />
          <stop offset="1" stopColor="#244855" />
        </linearGradient>
        <radialGradient id="gold-face" cx="0.35" cy="0.28" r="1.1">
          <stop offset="0" stopColor="#fbe9d0" />
          <stop offset="0.7" stopColor="#e64833" />
          <stop offset="1" stopColor="#874f41" />
        </radialGradient>
        <linearGradient id="ribbon-g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e64833" />
          <stop offset="1" stopColor="#874f41" />
        </linearGradient>
        <linearGradient id="peak-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#90aead" />
          <stop offset="1" stopColor="#244855" />
        </linearGradient>
      </defs>

      <path d="M60 34 L78 52 L72 72 L60 64 L48 72 L42 52 Z" fill="url(#ribbon-g)" />
      <path d="M60 34 L78 52 L72 72 L60 64 Z" fill="#ffffff" opacity="0.2" />
      <path d="M60 34 L42 52 L48 72 L60 64 Z" fill="#000000" opacity="0.14" />

      <rect x="52" y="58" width="16" height="14" rx="4" fill="#ffffff" opacity="0.95" />
      <rect x="56" y="61" width="8" height="9" rx="2" fill="#874f41" />

      <circle cx="64" cy="114" r="46" fill="#14242a" opacity="0.35" />
      <circle cx="60" cy="108" r="46" fill="url(#gold-bg)" />
      <circle cx="60" cy="108" r="38" fill="url(#gold-face)" />
      <circle cx="60" cy="108" r="38" fill="none" stroke="#fbe9d0" strokeWidth="2.5" opacity="0.9" />
      <circle cx="60" cy="108" r="44" fill="none" stroke="#90aead" strokeWidth="3" opacity="0.7" />

      <path d="M60 88 L74 116 H64 L60 106 L56 116 H46 Z" fill="url(#peak-g)" />
      <path d="M60 92 L70 114 L60 114 Z" fill="#90aead" opacity="0.55" />
      <path d="M60 88 L60 106 L56 116 L46 116 Z" fill="#244855" />

      <circle cx="60" cy="82" r="3" fill="#fbe9d0" />
      <path d="M60 76 V70 M60 88 V94 M54 82 H48 M66 82 H72" stroke="#fbe9d0" strokeWidth="1.5" strokeLinecap="round" />

      <path
        d="M60 124 l2.4 5.4 5.9 0.6 -4.3 4.1 1.1 5.9 -5.1 -3 -5.1 3 1.1 -5.9 -4.3 -4.1 5.9 -0.6 Z"
        fill="#fbe9d0"
      />
    </svg>
  );
}

// Lightweight, GPU-safe medal graphic presentation for non-hero sections (Rewards, CTA)
export function MedalShowcase({
  slug,
  eventName = "Official Finisher Medal",
  size = "rewards",
  className = "",
  showBadges = false,
}: {
  slug: string;
  eventName?: string;
  size?: "mobile" | "desktop" | "rewards" | "compact";
  className?: string;
  showBadges?: boolean;
}) {
  const images = getEventMedalImages(slug);
  const sizeConfig = {
    mobile: { maxH: "max-h-[260px]", containerMaxW: "max-w-[260px]" },
    desktop: { maxH: "max-h-[400px]", containerMaxW: "max-w-[360px]" },
    rewards: { maxH: "max-h-[290px] sm:max-h-[340px]", containerMaxW: "max-w-[260px] sm:max-w-[300px]" },
    compact: { maxH: "max-h-[180px]", containerMaxW: "max-w-[180px]" },
  }[size];

  return (
    <div className={`relative flex flex-col items-center justify-center select-none ${className}`}>
      {/* Soft atmospheric halo */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none -z-10">
        <div className="h-44 w-44 rounded-full bg-gradient-to-tr from-[#f59e0b]/20 via-[#e64833]/15 to-transparent blur-2xl opacity-75" />
      </div>

      <div className={`relative w-full ${sizeConfig.containerMaxW} flex items-center justify-center group`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images.front}
          alt={`${eventName} - Official Finisher Medal`}
          loading="lazy"
          decoding="async"
          className={`w-full h-auto ${sizeConfig.maxH} object-contain select-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.68)] filter brightness-105 contrast-[1.03] transition-transform duration-300 group-hover:scale-105`}
        />
        {/* Hardware-safe ground shadow */}
        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3/4 h-5 bg-black/60 rounded-full blur-md pointer-events-none -z-10" />
      </div>

      {showBadges && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 max-w-md px-1">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[0.65rem] sm:text-[0.7rem] font-medium text-zinc-300 backdrop-blur-md">
            <Award className="h-3 w-3 text-amber-400 shrink-0" />
            <span>Solid Metal Finisher Medal</span>
          </span>
        </div>
      )}
    </div>
  );
}
