"use client";

import React from "react";

export type RewardIconKey =
  | "medal"
  | "keychain"
  | "magnet"
  | "bib"
  | "hoodie"
  | "certificate"
  | "trophy"
  | "delivery";

export type RealisticIconVariant =
  | "photo3d"
  | "glossy3d"
  | "luxuryGold"
  | "clayGlass"
  | "enamelPin";

const PHOTO_SRC: Record<RewardIconKey, string> = {
  medal: "/images/farmers-day-medal-front.webp",
  keychain: "/images/icons/farmers-day/keychain.webp",
  magnet: "/images/icons/farmers-day/magnet.webp",
  bib: "/images/icons/farmers-day/bib.webp",
  hoodie: "/images/icons/farmers-day/hoodie.webp",
  certificate: "/images/icons/farmers-day/certificate.webp",
  trophy: "/images/icons/farmers-day/trophy.webp",
  delivery: "/images/icons/farmers-day/delivery.webp",
};

function RealisticSvgObject({
  type,
  uid,
  metallicMode = false,
}: {
  type: RewardIconKey;
  uid: string;
  metallicMode?: boolean;
}) {
  const g1 = `${uid}-${type}-g1`;
  const g2 = `${uid}-${type}-g2`;
  const g3 = `${uid}-${type}-g3`;

  switch (type) {
    case "medal":
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id={g1} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            <linearGradient id={g2} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="100%" stopColor="#14532d" />
            </linearGradient>
            <radialGradient id={g3} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="55%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#78350f" />
            </radialGradient>
          </defs>
          {/* Green Ribbon */}
          <path d="M18 4 L29 22 L21 25 L11 6 Z" fill={`url(#${g2})`} />
          <path d="M46 4 L35 22 L43 25 L53 6 Z" fill={`url(#${g2})`} />
          <path d="M24 4 L40 4 L35 22 L29 22 Z" fill="#16a34a" opacity="0.85" />
          {/* Metal Bail */}
          <rect x="27" y="18" width="10" height="6" rx="2" fill={`url(#${g1})`} />
          {/* Outer Laurel Rim */}
          <circle cx="32" cy="40" r="20" fill={`url(#${g1})`} />
          <circle cx="32" cy="40" r="16.5" fill={`url(#${g3})`} stroke="#fef3c7" strokeWidth="1.2" strokeOpacity="0.65" />
          <circle cx="32" cy="40" r="13" fill="#451a03" opacity="0.35" />
          {/* Star / Sun Emblem */}
          <circle cx="32" cy="36" r="5" fill="#fde047" />
          <path d="M20 46 Q32 41 44 46 L42 50 Q32 47 22 50 Z" fill="#fef08a" opacity="0.9" />
          <ellipse cx="26" cy="31" rx="7" ry="3" fill="#ffffff" opacity="0.32" transform="rotate(-25 26 31)" />
        </svg>
      );

    case "keychain":
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id={g1} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="50%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id={g2} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          {/* Steel Split Keyring */}
          <circle cx="24" cy="18" r="10.5" fill="none" stroke={`url(#${g1})`} strokeWidth="4.2" />
          <circle cx="24" cy="18" r="10.5" fill="none" stroke="#ffffff" strokeWidth="1" strokeOpacity="0.45" />
          {/* Chain Link */}
          <rect x="27" y="25" width="6" height="8" rx="3" fill={`url(#${g1})`} transform="rotate(15 30 29)" />
          {/* Gold Charm Medallion */}
          <circle cx="37" cy="43" r="15.5" fill={`url(#${g2})`} />
          <circle cx="37" cy="43" r="12.5" fill={metallicMode ? "#064e3b" : "#15803d"} stroke="#fef08a" strokeWidth="1.2" />
          {/* Wheat / Tractor Silhouette */}
          <path d="M37 35 L37 51 M33 39 L37 42 L41 39 M32 44 L37 47 L42 44" stroke="#fde047" strokeWidth="2" strokeLinecap="round" fill="none" />
          <ellipse cx="32" cy="36" rx="5" ry="2.2" fill="#ffffff" opacity="0.35" transform="rotate(-25 32 36)" />
        </svg>
      );

    case "magnet":
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id={g1} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={metallicMode ? "#fde047" : "#fb7185"} />
              <stop offset="100%" stopColor={metallicMode ? "#b45309" : "#be123c"} />
            </linearGradient>
            <linearGradient id={g2} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {/* 3D Collectible Magnet Plaque Backing */}
          <rect x="11" y="13" width="44" height="40" rx="10" fill="#1e293b" />
          <rect x="9" y="10" width="44" height="40" rx="10" fill={`url(#${g1})`} stroke="#fef3c7" strokeWidth="1.5" />
          {/* Horseshoe / Emblem Inside */}
          <path d="M22 22 V32 A9 9 0 0 0 40 32 V22" fill="none" stroke="#ffffff" strokeWidth="5.5" strokeLinecap="round" />
          <rect x="19" y="20" width="6" height="5" rx="1.5" fill={`url(#${g2})`} />
          <rect x="37" y="20" width="6" height="5" rx="1.5" fill={`url(#${g2})`} />
          {/* Gloss highlight */}
          <path d="M13 14 H49" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
          {/* Sparkle */}
          <circle cx="48" cy="16" r="2.5" fill="#fef08a" />
        </svg>
      );

    case "bib":
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id={g1} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <linearGradient id={g2} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={metallicMode ? "#d97706" : "#059669"} />
              <stop offset="100%" stopColor={metallicMode ? "#f59e0b" : "#10b981"} />
            </linearGradient>
          </defs>
          {/* Shadow Card */}
          <rect x="9" y="14" width="48" height="38" rx="6" fill="#0f172a" opacity="0.5" transform="rotate(2 33 33)" />
          {/* Bib Card */}
          <rect x="8" y="12" width="48" height="38" rx="6" fill={`url(#${g1})`} />
          {/* Top Header Strip */}
          <path d="M8 18 A6 6 0 0 1 14 12 H50 A6 6 0 0 1 56 18 V23 H8 Z" fill={`url(#${g2})`} />
          {/* Safety Pins / Corner Holes */}
          <circle cx="13" cy="17.5" r="1.8" fill="#0f172a" opacity="0.45" />
          <circle cx="51" cy="17.5" r="1.8" fill="#0f172a" opacity="0.45" />
          {/* Number */}
          <text x="32" y="40" textAnchor="middle" fill="#0f172a" fontSize="15" fontWeight="900" fontFamily="monospace">
            2350
          </text>
          <rect x="18" y="43" width="28" height="3" rx="1.5" fill="#f59e0b" />
        </svg>
      );

    case "hoodie":
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id={g1} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={metallicMode ? "#334155" : "#10b981"} />
              <stop offset="60%" stopColor={metallicMode ? "#1e293b" : "#047857"} />
              <stop offset="100%" stopColor={metallicMode ? "#0f172a" : "#064e3b"} />
            </linearGradient>
            <linearGradient id={g2} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {/* Sleeves + Body */}
          <path
            d="M21 15 L10 22 L6 42 L15 44 L18 29 L18 54 H46 V29 L49 44 L58 42 L54 22 L43 15 Z"
            fill={`url(#${g1})`}
          />
          {/* Hood */}
          <path d="M21 15 C21 7, 43 7, 43 15 C41 21, 23 21, 21 15 Z" fill="#065f46" stroke="#a7f3d0" strokeWidth="1" strokeOpacity="0.4" />
          {/* Drawstrings */}
          <line x1="28" y1="19" x2="27" y2="29" stroke={`url(#${g2})`} strokeWidth="2" strokeLinecap="round" />
          <line x1="36" y1="19" x2="37" y2="29" stroke={`url(#${g2})`} strokeWidth="2" strokeLinecap="round" />
          {/* Kangaroo Pocket */}
          <path d="M22 39 H42 L45 49 H19 Z" fill="#022c22" opacity="0.55" />
          {/* Gold Chest Emblem */}
          <circle cx="32" cy="31" r="4" fill={`url(#${g2})`} />
        </svg>
      );

    case "certificate":
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id={g1} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fffbeb" />
              <stop offset="100%" stopColor="#fde68a" />
            </linearGradient>
            <linearGradient id={g2} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <rect x="8" y="13" width="48" height="36" rx="5" fill={`url(#${g1})`} stroke="#d97706" strokeWidth="2.5" />
          <rect x="13" y="18" width="38" height="26" rx="2.5" fill="none" stroke="#15803d" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="17" y="22" width="22" height="3.5" rx="1.75" fill="#0f172a" opacity="0.75" />
          <rect x="17" y="29" width="16" height="2.5" rx="1.25" fill="#475569" opacity="0.55" />
          <rect x="17" y="34" width="14" height="2.5" rx="1.25" fill="#475569" opacity="0.55" />
          {/* Gold Ribbon Seal */}
          <path d="M40 42 L37 56 L43 52 L49 56 L46 42 Z" fill="#dc2626" />
          <circle cx="43" cy="39" r="7.5" fill={`url(#${g2})`} stroke="#fef3c7" strokeWidth="1.2" />
          <path d="M40 39 L42.2 41.2 L46.5 36.8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );

    case "trophy":
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id={g1} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
          {/* Handles */}
          <path d="M18 14 H11 C9 22, 12 28, 19 29" fill="none" stroke={`url(#${g1})`} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M46 14 H53 C55 22, 52 28, 45 29" fill="none" stroke={`url(#${g1})`} strokeWidth="3.5" strokeLinecap="round" />
          {/* Cup */}
          <path d="M18 10 H46 V24 C46 33, 39 39, 32 39 C25 39, 18 33, 18 24 Z" fill={`url(#${g1})`} />
          <ellipse cx="26" cy="19" rx="3" ry="7" fill="#ffffff" opacity="0.32" />
          {/* Stem & Pedestal */}
          <rect x="28.5" y="38" width="7" height="10" fill={`url(#${g1})`} />
          <rect x="21" y="47" width="22" height="5" rx="2" fill={`url(#${g1})`} />
          <rect x="17" y="51" width="30" height="6" rx="2.5" fill="#1e293b" stroke="#f59e0b" strokeWidth="1" />
        </svg>
      );

    case "delivery":
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id={g1} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={metallicMode ? "#f59e0b" : "#34d399"} />
              <stop offset="100%" stopColor={metallicMode ? "#92400e" : "#059669"} />
            </linearGradient>
            <linearGradient id={g2} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {/* Cargo Box */}
          <rect x="7" y="16" width="32" height="26" rx="4" fill={`url(#${g1})`} />
          <rect x="13" y="21" width="16" height="4" rx="2" fill="#ffffff" opacity="0.35" />
          {/* Cab */}
          <path d="M39 23 H51 L57 32 V42 H39 Z" fill="#f8fafc" />
          <path d="M42 26 H49.5 L53.5 32 H42 Z" fill="#0284c7" />
          {/* Bumper & Gold Stripe */}
          <rect x="7" y="37" width="50" height="5" rx="2" fill={`url(#${g2})`} />
          {/* Wheels */}
          <circle cx="18" cy="45" r="6" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
          <circle cx="18" cy="45" r="2" fill="#fde047" />
          <circle cx="47" cy="45" r="6" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
          <circle cx="47" cy="45" r="2" fill="#fde047" />
        </svg>
      );
  }
}

export function RealisticRewardIcon({
  type,
  variant = "photo3d",
  uid = "default",
}: {
  type: RewardIconKey;
  variant?: RealisticIconVariant;
  uid?: string;
}) {
  if (variant === "photo3d") {
    return (
      <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl border border-amber-400/30 bg-gradient-to-br from-[#19222d] via-[#0e141c] to-[#080c10] p-2 shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_8px_20px_rgba(0,0,0,0.5)] overflow-hidden transition-transform duration-300 group-hover:scale-105">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(251,191,36,0.22),transparent_65%)]"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={PHOTO_SRC[type]}
          alt={type}
          className="relative z-10 h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)] select-none"
        />
      </div>
    );
  }

  if (variant === "glossy3d") {
    return (
      <div className="relative flex h-13 w-13 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-gradient-to-br from-white/15 via-white/5 to-black/30 p-2 shadow-[inset_0_1px_2px_rgba(255,255,255,0.35),0_8px_18px_rgba(0,0,0,0.4)] backdrop-blur-md transition-transform duration-300 group-hover:scale-105">
        <RealisticSvgObject type={type} uid={uid} />
      </div>
    );
  }

  if (variant === "luxuryGold") {
    return (
      <div className="relative flex h-13 w-13 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-full border-2 border-amber-400/50 bg-gradient-to-b from-[#231b0d] via-[#121916] to-[#080c0a] p-2.5 shadow-[0_0_20px_rgba(245,158,11,0.25),inset_0_2px_4px_rgba(253,224,71,0.2)] transition-transform duration-300 group-hover:scale-105">
        <RealisticSvgObject type={type} uid={uid} metallicMode />
      </div>
    );
  }

  if (variant === "clayGlass") {
    return (
      <div className="relative flex h-13 w-13 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-[18px] border border-emerald-300/35 bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-amber-500/20 p-2 shadow-[inset_0_2px_6px_rgba(255,255,255,0.28),0_10px_22px_rgba(16,185,129,0.2)] backdrop-blur-xl transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-2">
        <RealisticSvgObject type={type} uid={uid} />
      </div>
    );
  }

  // enamelPin
  return (
    <div className="relative flex h-13 w-13 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300/75 bg-gradient-to-br from-[#0f291e] via-[#143326] to-[#0a1c14] p-2 shadow-[0_4px_0_#92400e,0_10px_20px_rgba(0,0,0,0.55)] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105">
      <RealisticSvgObject type={type} uid={uid} />
    </div>
  );
}
