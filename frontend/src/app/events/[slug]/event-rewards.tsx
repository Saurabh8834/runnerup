"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Award,
  KeyRound,
  Magnet,
  Medal,
  Shirt,
  Sparkles,
  Ticket,
  Trophy,
  Truck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PublicEvent } from "../../data/events";
import { appendAffiliateRef, useAffiliateCode } from "../../../lib/affiliate";
import { Reveal, SectionHeader } from "./reveal";
import { RealisticRewardIcon, type RewardIconKey } from "./realistic-reward-icons";

type RewardItem = {
  icon: LucideIcon;
  iconKey: RewardIconKey;
  title: string;
  desc: string;
  badge: string;
  iconBg: string;
  iconColor: string;
  borderHover: string;
  badgeClass: string;
  glowClass: string;
};

const defaultItems: RewardItem[] = [
  {
    icon: Medal,
    iconKey: "medal",
    title: "Finisher Medal",
    desc: "Authentic heavyweight die-cast metal medal with custom ribbon.",
    badge: "3D Die-Cast",
    iconBg: "from-amber-400/25 via-amber-500/15 to-orange-500/10 border-amber-400/40",
    iconColor: "text-amber-300",
    borderHover: "hover:border-amber-400/50",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-400/30",
    glowClass: "from-amber-500/15",
  },
  {
    icon: Ticket,
    iconKey: "bib",
    title: "Digital Race Bib",
    desc: "Personalized official digital bib with your name and runner number.",
    badge: "Personalized",
    iconBg: "from-sky-400/25 via-cyan-500/15 to-blue-500/10 border-sky-400/40",
    iconColor: "text-sky-300",
    borderHover: "hover:border-sky-400/50",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-400/30",
    glowClass: "from-sky-500/15",
  },
  {
    icon: Shirt,
    iconKey: "hoodie",
    title: "Podium T-Shirt",
    desc: "Exclusive athletic DRI-FIT performance t-shirt for top 3 finishers.",
    badge: "Top 3 Award",
    iconBg: "from-rose-400/25 via-orange-500/15 to-amber-500/10 border-rose-400/40",
    iconColor: "text-rose-300",
    borderHover: "hover:border-rose-400/50",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-400/30",
    glowClass: "from-rose-500/15",
  },
  {
    icon: Award,
    iconKey: "certificate",
    title: "E-Certificate",
    desc: "Official QR-verified certificate with your distance and finish time.",
    badge: "QR Verified",
    iconBg: "from-emerald-400/25 via-teal-500/15 to-green-500/10 border-emerald-400/40",
    iconColor: "text-emerald-300",
    borderHover: "hover:border-emerald-400/50",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
    glowClass: "from-emerald-500/15",
  },
  {
    icon: Trophy,
    iconKey: "trophy",
    title: "Hall of Fame",
    desc: "Nationwide leaderboard ranking with verified finish badge.",
    badge: "Pan-India",
    iconBg: "from-violet-400/25 via-purple-500/15 to-indigo-500/10 border-violet-400/40",
    iconColor: "text-violet-300",
    borderHover: "hover:border-violet-400/50",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-400/30",
    glowClass: "from-violet-500/15",
  },
  {
    icon: Truck,
    iconKey: "delivery",
    title: "Free Delivery",
    desc: "100% free tracked courier delivery across all pincodes in India.",
    badge: "₹0 Shipping",
    iconBg: "from-lime-400/25 via-emerald-500/15 to-teal-500/10 border-lime-400/40",
    iconColor: "text-lime-300",
    borderHover: "hover:border-lime-400/50",
    badgeClass: "bg-lime-500/15 text-lime-300 border-lime-400/30",
    glowClass: "from-lime-500/15",
  },
];

export function EventRewards({ event }: { event?: PublicEvent }) {
  const pathname = usePathname();
  const affRef = useAffiliateCode();
  const isFarmersDay =
    Boolean(event?.slug?.toLowerCase().includes("farmer")) ||
    Boolean(event?.name?.toLowerCase().includes("farmer")) ||
    Boolean(pathname?.toLowerCase().includes("farmer"));

  const isKinetic =
    Boolean(event?.slug?.toLowerCase().includes("kinetic")) ||
    Boolean(event?.name?.toLowerCase().includes("kinetic")) ||
    Boolean(pathname?.toLowerCase().includes("kinetic"));

  const isAirForce =
    event?.slug?.includes("air-force") ||
    event?.name?.toLowerCase().includes("air force");

  const farmersOnlyItems: RewardItem[] = isFarmersDay
    ? [
        {
          icon: KeyRound,
          iconKey: "keychain",
          title: "Custom Keychain",
          desc: "Custom RunnerUp keepsake keychain included in every finisher box.",
          badge: "Included",
          iconBg: "from-yellow-400/25 via-amber-500/15 to-orange-500/10 border-yellow-400/40",
          iconColor: "text-yellow-300",
          borderHover: "hover:border-yellow-400/50",
          badgeClass: "bg-yellow-500/15 text-yellow-300 border-yellow-400/30",
          glowClass: "from-yellow-500/15",
        },
        {
          icon: Magnet,
          iconKey: "magnet",
          title: "Collectible Fridge Magnet",
          desc: "Exclusive RunnerUp collectible fridge magnet packed alongside your finisher medal.",
          badge: "Bonus Gift",
          iconBg: "from-fuchsia-400/25 via-pink-500/15 to-rose-500/10 border-fuchsia-400/40",
          iconColor: "text-fuchsia-300",
          borderHover: "hover:border-fuchsia-400/50",
          badgeClass: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/30",
          glowClass: "from-fuchsia-500/15",
        },
      ]
    : [];

  const dynamicItems: RewardItem[] = [
    {
      ...defaultItems[0],
      desc: isFarmersDay
        ? "3D Sculpted Farmers Day Solid Metal Medal ('Respect the Hands That Feed Us') with green ribbon."
        : isKinetic
          ? "Exclusive 3D Sculpted Kinetic Finisher Medal delivered to your door."
          : isAirForce
            ? "100% Solid Metal Finisher Medal delivered right to your doorstep."
            : defaultItems[0].desc,
    },
    ...farmersOnlyItems,
    isFarmersDay
      ? {
          ...defaultItems[1],
          desc: "Personalized Farmers Day Official Digital Bib with your name, distance & runner number.",
        }
      : defaultItems[1],
    {
      ...defaultItems[2],
      title: isKinetic || isFarmersDay ? "Premium Hoodie" : "Podium T-Shirt",
      desc: isKinetic
        ? "Exclusive premium heavyweight hoodie awarded to top 3 podium finishers — eligible across all distances in the Running category only."
        : isFarmersDay
          ? "Exclusive premium heavyweight hoodie awarded to top 3 podium finishers."
          : defaultItems[2].desc,
    },
    ...defaultItems.slice(3),
  ];

  return (
    <section id="rewards" className="scroll-mt-24 border-b border-white/10 py-10 sm:py-14 bg-black/40">
      <div className="container-page max-w-6xl mx-auto px-4 sm:px-6">
        <SectionHeader
          eyebrow={isFarmersDay ? "Farmers Day Official Kit" : "What you receive"}
          title={
            <>
              A finish you&rsquo;ll be{" "}
              <span className="text-gold">proud to own</span>
            </>
          }
          lead={
            isFarmersDay
              ? "Every verified Farmers Day finisher (23–30 Dec) receives the medal, keychain, fridge magnet, bib & certificate — delivered free across India."
              : "Every verified finisher receives a complete official kit — delivered free across India."
          }
        />

        {/* Modern 2-column responsive reward cards with realistic 3D icons on Farmers Day */}
        <div className="mt-8 sm:mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 items-stretch">
          {dynamicItems.map(({ icon: Icon, iconKey, title, desc, badge, iconBg, iconColor, borderHover, badgeClass, glowClass }, i) => (
            <Reveal key={title} delay={i * 0.04} className="h-full flex flex-col">
              <article
                className={`group relative overflow-hidden h-full flex items-center gap-4 rounded-2xl border border-white/10 bg-gradient-to-br from-[#131a22] via-[#0f151c] to-[#0a0f14] p-4 sm:p-5 transition-all duration-300 hover:-translate-y-0.5 ${borderHover} hover:shadow-[0_12px_32px_rgba(0,0,0,0.45)]`}
              >
                {/* Subtle ambient glow in top-left */}
                <div
                  aria-hidden
                  className={`pointer-events-none absolute -left-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br ${glowClass} to-transparent blur-2xl opacity-60 group-hover:opacity-100 transition-opacity`}
                />

                {isFarmersDay ? (
                  <RealisticRewardIcon type={iconKey} variant="photo3d" uid={`farmers-reward-${i}`} />
                ) : (
                  <span
                    className={`relative z-10 flex h-12 w-12 sm:h-13 sm:w-13 shrink-0 items-center justify-center rounded-2xl border bg-gradient-to-br ${iconBg} ${iconColor} shadow-inner transition-transform duration-300 group-hover:scale-105`}
                  >
                    <Icon className="h-6 w-6 drop-shadow-sm" strokeWidth={2.1} />
                  </span>
                )}

                <div className="relative z-10 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm sm:text-[0.95rem] font-extrabold tracking-tight text-white truncate">
                      {title}
                    </h3>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[0.6rem] font-extrabold uppercase tracking-wider ${badgeClass}`}
                    >
                      {badge}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-300/85 leading-relaxed">
                    {desc}
                  </p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        {/* Value Callout Footer Banner */}
        <Reveal delay={0.3}>
          <div className="mt-6 sm:mt-8 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-[#14242a] to-emerald-500/10 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-400/25 to-emerald-500/20 text-amber-300 shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-black text-white">
                  {isFarmersDay
                    ? "Official Farmers Day Kit Worth ₹1,200+ Included"
                    : "Official Finisher Kit Worth ₹900+ Included"}
                </p>
                <p className="text-xs text-zinc-300/80">
                  {isFarmersDay
                    ? "Medal + Keychain + Fridge Magnet + Digital Kit · Zero extra courier charges"
                    : "Zero extra courier charges · 100% guaranteed delivery to your door"}
                </p>
              </div>
            </div>
            <Link
              href={appendAffiliateRef(
                event?.slug ? `/register?event=${encodeURIComponent(event.slug)}` : "/register",
                affRef,
              )}
              className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-gradient-to-r from-[#e64833] via-[#ff5e3a] to-[#d63b25] text-white text-xs font-black uppercase tracking-wider hover:scale-105 active:scale-95 transition-all shadow-md shrink-0 inline-flex items-center justify-center gap-1.5"
            >
              <span>Claim Your Kit</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
