"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Camera, ShieldCheck, Upload, X, ArrowRight, Award } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { SubmitPhotoModal } from "../components/submit-photo-modal";
import {
  galleryCategories,
  galleryItems as staticGalleryItems,
  type GalleryCategory,
  type GalleryItem,
} from "../data/gallery";
import { fetchGalleryContent } from "../../lib/events-api";

function GalleryCard({
  item,
  index,
  onOpen,
}: {
  item: GalleryItem;
  index: number;
  onOpen: (item: GalleryItem) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const subtitleParts = [
    item.event,
    item.location && item.location.toLowerCase() !== "india" ? item.location : item.date,
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="group flex h-full w-full flex-col overflow-hidden rounded-3xl border border-[#90aead]/20 bg-[#172c34] text-left shadow-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-[#e64833]/70 hover:shadow-[0_14px_36px_rgba(230,72,51,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e64833] cursor-pointer"
    >
      {/* Clean unobstructed photo area — zero pills or text blocking faces/medals */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#102026]">
        {!loaded ? (
          <div aria-hidden className="absolute inset-0 animate-pulse bg-[#1c3540]" />
        ) : null}
        <Image
          alt={item.title}
          src={item.image}
          fill
          loading={index < 4 ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className={`object-cover object-top transition-all duration-500 ease-out group-hover:scale-105 ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>

      {/* Metadata footer cleanly BELOW the photo */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5 sm:p-4 border-t border-white/[0.06]">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="rounded-full border border-[#90aead]/30 bg-[#102026] px-2.5 py-0.5 text-[0.58rem] font-black uppercase tracking-wider text-[#fbe9d0]">
              {item.category}
            </span>
            {item.isVerifiedFinisher ? (
              <span
                title="Verified RunnerUp Finisher"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[0.58rem] font-black uppercase tracking-wider text-emerald-300"
              >
                <ShieldCheck className="h-3 w-3 shrink-0" />
                Verified
              </span>
            ) : null}
          </div>

          <h3 className="font-display font-black text-xs sm:text-sm uppercase tracking-tight text-white line-clamp-2 group-hover:text-[#fbe9d0] transition-colors leading-snug">
            {item.title}
          </h3>
        </div>

        <p className="text-[0.68rem] sm:text-xs font-medium text-[#90aead] truncate">
          {subtitleParts.join(" · ")}
        </p>
      </div>
    </button>
  );
}

function Lightbox({ item, onClose }: { item: GalleryItem; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal
      aria-label={item.title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
        onClick={onClose}
      />
      <motion.div
        className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#90aead]/25 bg-[#172c34] shadow-2xl"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: "spring", stiffness: 360, damping: 30 }}
      >
        <div className="relative aspect-[4/3] w-full shrink-0 bg-[#0d171c] sm:aspect-[16/11]">
          <Image
            alt={item.title}
            src={item.image}
            fill
            className="object-contain"
            sizes="(max-width: 768px) 100vw, 768px"
            priority
          />
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="absolute top-4 right-4 grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-black/60 text-white backdrop-blur-md transition hover:bg-black/80 shadow-lg cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto p-5 sm:p-7 text-white">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#e64833]/40 bg-[#e64833]/15 px-3 py-1 text-xs font-black uppercase tracking-wider text-[#fbe9d0]">
              {item.category}
            </span>
            {item.isVerifiedFinisher ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-black uppercase tracking-wider text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Finisher
              </span>
            ) : null}
            {item.date && (
              <span className="text-xs text-[#90aead] font-medium">{item.date}</span>
            )}
          </div>
          <h2 className="mt-3 font-display font-black text-2xl uppercase tracking-tight text-white sm:text-3xl">
            {item.title}
          </h2>
          <p className="mt-2 text-sm text-[#90aead] font-medium">
            {item.event}
            <span className="mx-2 text-white/30">·</span>
            <span className="text-[#fbe9d0]">{item.location}</span>
            {item.submittedBy ? (
              <>
                <span className="mx-2 text-white/30">·</span>
                <span className="text-slate-300">by {item.submittedBy}</span>
              </>
            ) : null}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}

const LEGACY_SEEDED_PNG_MAP: Record<string, string> = {
  "/images/sunrise-finish.png": "/images/sunrise-finish.svg",
  "/images/club-push.png": "/images/club-push.svg",
  "/images/first-medal.png": "/images/first-medal.svg",
  "/images/weekend-long-run.png": "/images/weekend-long-run.svg",
  "/images/mountain-run-hero.png": "/images/mountain-run-hero.svg",
};

function ensureSvgPath(src: string): string {
  if (!src) return "/images/trail-summit.svg";
  return LEGACY_SEEDED_PNG_MAP[src] ?? src;
}

export function GalleryClient({ initialItems }: { initialItems?: GalleryItem[] }) {
  const [category, setCategory] = useState<GalleryCategory>("All");
  const [active, setActive] = useState<GalleryItem | null>(null);
  const [items, setItems] = useState<GalleryItem[]>(() =>
    initialItems && initialItems.length > 0
      ? initialItems.map((item) => ({ ...item, image: ensureSvgPath(item.image) }))
      : staticGalleryItems,
  );
  const [showSubmit, setShowSubmit] = useState(false);
  const hasInitialItems = Boolean(initialItems && initialItems.length > 0);

  useEffect(() => {
    if (hasInitialItems) return;
    let cancelled = false;
    void fetchGalleryContent().then((rows) => {
      if (cancelled || !rows || rows.length === 0) return;
      const realRows = rows.filter((row) => row.image && !row.image.toLowerCase().endsWith(".svg"));
      if (realRows.length === 0) return;
      const mapped = realRows.map((row) => ({
        id: row.id,
        title: row.title,
        event: row.event,
        location: row.location,
        date: row.date,
        category: (row.category as GalleryItem["category"]) || "Community",
        image: ensureSvgPath(row.image),
        submittedBy: row.submittedBy ?? null,
        isVerifiedFinisher: Boolean(row.isVerifiedFinisher),
      }));
      const seen = new Set(mapped.map((i) => i.image));
      setItems([...mapped, ...staticGalleryItems.filter((item) => !seen.has(item.image))]);
    });
    return () => {
      cancelled = true;
    };
  }, [hasInitialItems]);

  const filtered = useMemo(() => {
    if (category === "All") return items;
    return items.filter((item) => item.category === category);
  }, [category, items]);

  return (
    <div className="min-w-0">

      {/* ── COMPACT PHOTO-FIRST HEADER (WARM IVORY #fbf6ee) ───────────── */}
      <section className="relative overflow-hidden border-b border-[#90aead]/20 pt-22 pb-6 sm:pt-26 sm:pb-8 isolate text-[#14242a] bg-[#fbf6ee]">
        <div aria-hidden className="pointer-events-none absolute top-1/3 left-1/2 -z-10 h-[320px] w-[520px] -translate-x-1/2 rounded-full bg-[#90aead]/15 blur-[120px]" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-center sm:text-left">
            <div>
              <h1 className="font-display font-black text-3xl sm:text-5xl uppercase tracking-tight text-[#14242a] leading-none">
                RUNNERS <span className="text-[#e64833]">HUB</span>
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-[#244855] font-medium">
                Real finisher photos &amp; medal moments from athletes across India.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmit(true)}
              className="neon-btn-blue shrink-0 self-center sm:self-auto inline-flex items-center gap-2 rounded-full px-6 py-2.5 sm:py-3 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Upload Your Photo</span>
            </button>
          </div>
        </div>
      </section>

      {/* ── PHOTO GRID & FILTERS (DARK #14242a) ───────────────────────── */}
      <section className="relative pt-6 pb-16 sm:pt-8 sm:pb-20 bg-[#14242a] text-[#fcf8f2] border-b border-white/10 overflow-hidden isolate">
        <div aria-hidden className="pointer-events-none absolute top-1/2 left-10 -z-10 h-[350px] w-[350px] -translate-y-1/2 rounded-full bg-[#244855]/35 blur-[130px]" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Clean Filter Pills directly above photos */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
            {galleryCategories.map((cat) => {
              const on = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 rounded-full px-4 py-1.5 sm:py-2 text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                    on
                      ? "bg-[#e64833] text-[#fbe9d0] shadow-lg shadow-[#e64833]/30 border border-[#e64833]"
                      : "border border-[#90aead]/30 bg-[#172c34] text-[#90aead] hover:border-[#90aead]/60 hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Photo Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3.5 sm:mt-7 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {filtered.map((item, index) => (
              <GalleryCard
                key={item.id}
                item={item}
                index={index}
                onOpen={setActive}
              />
            ))}
          </div>

          {filtered.length === 0 ? (
            <motion.div
              className="mt-16 flex flex-col items-center gap-3 text-center py-12 rounded-3xl border border-[#90aead]/20 bg-[#172c34] shadow-2xl"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Camera className="h-10 w-10 text-[#90aead]" strokeWidth={1.5} />
              <p className="text-sm font-bold text-slate-300">No moments found in this category yet.</p>
            </motion.div>
          ) : null}
        </div>
      </section>

      {/* ── SECTION 3: SUBMIT MOMENT BANNER (WARM IVORY #fbf6ee) ──────── */}
      <section className="relative py-16 sm:py-20 bg-[#fbf6ee] text-[#14242a] overflow-hidden isolate border-b border-[#90aead]/20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-[#90aead]/30 bg-white p-8 sm:p-12 shadow-xl flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-xl text-center md:text-left">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#e64833]/30 bg-[#e64833]/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#e64833]">
                <Award className="h-3.5 w-3.5" />
                GET FEATURED
              </span>
              <h2 className="mt-4 font-display font-black text-3xl sm:text-4xl uppercase tracking-tight text-[#14242a]">
                EARNED YOUR MEDAL? <span className="text-[#e64833]">SHOW IT ON RUNNERS HUB!</span>
              </h2>
              <p className="mt-3 text-sm text-[#244855] font-medium leading-relaxed">
                Upload a real photo of you running, crossing the finish line, or holding your medal. Please do not upload Strava/GPS activity proof screenshots here.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmit(true)}
              className="neon-btn-blue shrink-0 inline-flex items-center gap-2.5 rounded-full px-8 py-4 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-xl hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Upload Your Photo</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Floating Submit Button for Quick Mobile Access */}
      <motion.button
        type="button"
        onClick={() => setShowSubmit(true)}
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="fixed bottom-20 right-4 z-40 flex items-center gap-2 rounded-full border border-[#90aead]/30 bg-[#14242a]/90 px-3.5 py-2.5 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-2xl backdrop-blur-md hover:border-[#e64833] cursor-pointer sm:hidden"
      >
        <Upload className="h-4 w-4 text-[#e64833]" />
        <span>Submit Photo</span>
      </motion.button>

      <AnimatePresence>
        {active ? <Lightbox item={active} onClose={() => setActive(null)} /> : null}
        {showSubmit ? <SubmitPhotoModal onClose={() => setShowSubmit(false)} /> : null}
      </AnimatePresence>
    </div>
  );
}
