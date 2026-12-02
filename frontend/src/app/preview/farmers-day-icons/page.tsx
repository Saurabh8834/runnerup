"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Sparkles } from "lucide-react";
import { PageShell } from "../../components/app-shell";
import {
  RealisticRewardIcon,
  type RealisticIconVariant,
  type RewardIconKey,
} from "../../events/[slug]/realistic-reward-icons";

type CardSpec = {
  iconKey: RewardIconKey;
  title: string;
  desc: string;
  badge: string;
  badgeClass: string;
  borderHover: string;
  glowClass: string;
};

const FARMERS_CARDS: CardSpec[] = [
  {
    iconKey: "medal",
    title: "Finisher Medal",
    desc: "3D Sculpted Farmers Day Solid Metal Medal ('Respect the Hands That Feed Us') with green ribbon.",
    badge: "3D Die-Cast",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-400/30",
    borderHover: "hover:border-amber-400/50",
    glowClass: "from-amber-500/15",
  },
  {
    iconKey: "keychain",
    title: "Custom Keychain",
    desc: "Custom RunnerUp keepsake keychain included in every finisher box.",
    badge: "Included",
    badgeClass: "bg-yellow-500/15 text-yellow-300 border-yellow-400/30",
    borderHover: "hover:border-yellow-400/50",
    glowClass: "from-yellow-500/15",
  },
  {
    iconKey: "magnet",
    title: "Collectible Fridge Magnet",
    desc: "Exclusive RunnerUp collectible fridge magnet packed alongside your finisher medal.",
    badge: "Bonus Gift",
    badgeClass: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/30",
    borderHover: "hover:border-fuchsia-400/50",
    glowClass: "from-fuchsia-500/15",
  },
  {
    iconKey: "bib",
    title: "Digital Race Bib",
    desc: "Personalized Farmers Day Official Digital Bib with your name, distance & runner number.",
    badge: "Personalized",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-400/30",
    borderHover: "hover:border-sky-400/50",
    glowClass: "from-sky-500/15",
  },
  {
    iconKey: "hoodie",
    title: "Premium Hoodie",
    desc: "Exclusive premium heavyweight hoodie awarded to top 3 podium finishers.",
    badge: "Top 3 Award",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-400/30",
    borderHover: "hover:border-rose-400/50",
    glowClass: "from-rose-500/15",
  },
  {
    iconKey: "certificate",
    title: "E-Certificate",
    desc: "Official QR-verified certificate with your distance and finish time.",
    badge: "QR Verified",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
    borderHover: "hover:border-emerald-400/50",
    glowClass: "from-emerald-500/15",
  },
  {
    iconKey: "trophy",
    title: "Hall of Fame",
    desc: "Nationwide leaderboard ranking with verified finish badge.",
    badge: "Pan-India",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-400/30",
    borderHover: "hover:border-violet-400/50",
    glowClass: "from-violet-500/15",
  },
  {
    iconKey: "delivery",
    title: "Free Delivery",
    desc: "100% free tracked courier delivery across all pincodes in India.",
    badge: "₹0 Shipping",
    badgeClass: "bg-lime-500/15 text-lime-300 border-lime-400/30",
    borderHover: "hover:border-lime-400/50",
    glowClass: "from-lime-500/15",
  },
];

const OPTIONS: Array<{
  id: RealisticIconVariant;
  num: number;
  name: string;
  tagline: string;
  recommended?: boolean;
  cardSurface: string;
}> = [
  {
    id: "photo3d",
    num: 1,
    name: "Option 1 — Real 3D Studio Product Renders",
    tagline: "Photorealistic 3D-rendered objects (real Farmers Day medal + 3D keychain, magnet, hoodie, scroll, trophy & delivery van).",
    recommended: true,
    cardSurface: "bg-gradient-to-br from-[#141c25] via-[#0e141b] to-[#090d12] border-white/10",
  },
  {
    id: "glossy3d",
    num: 2,
    name: "Option 2 — Apple / Fluent 3D Glossy Color",
    tagline: "Tactile volumetric 3D illustrated icons with soft frosted highlights and vibrant studio color gradients.",
    cardSurface: "bg-gradient-to-br from-[#131922] via-[#10161e] to-[#0a0e14] border-white/15",
  },
  {
    id: "luxuryGold",
    num: 3,
    name: "Option 3 — Sculpted Gold & Emerald Medal Relief",
    tagline: "Circular obsidian medallions with brushed gold & forest-green metallic relief matching the Farmers Day medal finish.",
    cardSurface: "bg-gradient-to-br from-[#141a16] via-[#0e1411] to-[#080c0a] border-amber-500/20",
  },
  {
    id: "clayGlass",
    num: 4,
    name: "Option 4 — Iridescent Glass & 3D Claymorphic",
    tagline: "3D colorful objects inside emerald-gold frosted glass capsules with playful tilt-on-hover animation.",
    cardSurface: "bg-gradient-to-br from-[#101d1b] via-[#0c1518] to-[#090f12] border-emerald-400/20",
  },
  {
    id: "enamelPin",
    num: 5,
    name: "Option 5 — Collectible 3D Enamel Pin Badges",
    tagline: "Die-struck raised gold-rimmed souvenir pin aesthetic with rich emerald backing and tactile depth.",
    cardSurface: "bg-gradient-to-br from-[#151c17] via-[#101612] to-[#090d0b] border-amber-400/25",
  },
];

export default function FarmersDayIconOptionsPreviewPage() {
  const [picked, setPicked] = useState<RealisticIconVariant>("photo3d");

  return (
    <PageShell>
      <div className="min-h-screen bg-[#070a0e] text-white pt-24 pb-20">
        <div className="container-page max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <Link
                href="/events/farmers-day-virtual-challenge-2026"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 mb-3"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Farmers Day Event Page
              </Link>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-emerald-300">
                  <Sparkles className="h-3 w-3" /> Local UI Icon Picker
                </span>
                <span className="text-xs text-zinc-400 font-mono">5 Realistic Styles</span>
              </div>
              <h1 className="mt-2 font-display text-2xl sm:text-4xl font-black uppercase tracking-tight">
                Choose Your Farmers Day <span className="text-amber-400">Reward Icons</span>
              </h1>
              <p className="mt-1.5 text-sm text-zinc-400 max-w-2xl">
                Compare all 5 realistic icon &amp; card styles below. Tell me Option 1, 2, 3, 4, or 5 and I will apply it directly to the Farmers Day event page.
              </p>
            </div>
          </div>

          {/* 5 Full Preview Sections */}
          <div className="space-y-14">
            {OPTIONS.map((opt) => {
              const isSelected = picked === opt.id;
              return (
                <section
                  key={opt.id}
                  onClick={() => setPicked(opt.id)}
                  className={`rounded-3xl border p-5 sm:p-8 transition-all cursor-pointer ${
                    isSelected
                      ? "border-amber-400/70 bg-[#0d141c] shadow-[0_0_40px_rgba(245,158,11,0.16)]"
                      : "border-white/10 bg-[#0b1016]/80 hover:border-white/25"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-white/10">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg sm:text-xl font-black text-white">{opt.name}</h2>
                        {opt.recommended && (
                          <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                            ★ Recommended
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-zinc-400">{opt.tagline}</p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPicked(opt.id);
                      }}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider transition-all ${
                        isSelected
                          ? "bg-amber-400 text-black shadow-md"
                          : "bg-white/10 text-zinc-300 hover:bg-white/20"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isSelected ? `Selected: Option ${opt.num}` : `Preview Option ${opt.num}`}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 items-stretch">
                    {FARMERS_CARDS.map((card) => (
                      <article
                        key={`${opt.id}-${card.iconKey}`}
                        className={`group relative overflow-hidden h-full flex items-center gap-4 rounded-2xl border p-4 sm:p-5 transition-all duration-300 hover:-translate-y-0.5 ${opt.cardSurface} ${card.borderHover} hover:shadow-[0_12px_30px_rgba(0,0,0,0.45)]`}
                      >
                        <div
                          aria-hidden
                          className={`pointer-events-none absolute -left-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br ${card.glowClass} to-transparent blur-2xl opacity-55 group-hover:opacity-100 transition-opacity`}
                        />

                        <RealisticRewardIcon
                          type={card.iconKey}
                          variant={opt.id}
                          uid={`opt-${opt.num}`}
                        />

                        <div className="relative z-10 min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm sm:text-[0.95rem] font-extrabold tracking-tight text-white truncate">
                              {card.title}
                            </h3>
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[0.6rem] font-extrabold uppercase tracking-wider ${card.badgeClass}`}
                            >
                              {card.badge}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-300/85 leading-relaxed">
                            {card.desc}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
