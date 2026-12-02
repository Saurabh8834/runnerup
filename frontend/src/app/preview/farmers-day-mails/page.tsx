"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Monitor, Smartphone, Sparkles } from "lucide-react";
import { PageShell } from "../../components/app-shell";
import {
  MAIL_DESIGNS,
  renderMailDesignHtml,
  type MailKind,
} from "./mail-designs";

export default function FarmersDayMailDesignsPreviewPage() {
  const [kind, setKind] = useState<MailKind>("promo");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");

  return (
    <PageShell>
      <div className="min-h-screen bg-[#070a0e] text-white pt-24 pb-20">
        <div className="container-page max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          {/* Header & Controls */}
          <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#0f1720] via-[#0c1218] to-[#080c10] p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" /> 5 Email UI Designs · Local Preview Only
                </div>
                <h1 className="mt-2.5 text-2xl sm:text-3xl font-black tracking-tight text-white">
                  Farmers Day — Choose Your Email UI Design
                </h1>
                <p className="mt-1 text-sm text-zinc-300 max-w-2xl">
                  Compare all 5 email UI designs below. Toggle between{" "}
                  <strong className="text-amber-300">All-Users Promo Invite (EARLY100)</strong> and{" "}
                  <strong className="text-emerald-300">Registration Confirmation Mail</strong>, and
                  test Desktop vs Mobile width before telling me which design (#1–#5) to use.
                </p>
              </div>
              <Link
                href="/events/farmers-day-virtual-challenge-2026"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2 text-xs font-bold text-white transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Event Page
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
              {/* Kind Toggle */}
              <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1">
                <button
                  type="button"
                  onClick={() => setKind("promo")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                    kind === "promo"
                      ? "bg-amber-500 text-slate-950 shadow"
                      : "text-zinc-300 hover:text-white"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" /> Promo Invite (EARLY100 · ₹449)
                </button>
                <button
                  type="button"
                  onClick={() => setKind("confirmation")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                    kind === "confirmation"
                      ? "bg-emerald-500 text-slate-950 shadow"
                      : "text-zinc-300 hover:text-white"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" /> Registration Confirmation Mail
                </button>
              </div>

              {/* Viewport Toggle */}
              <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-1">
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    viewport === "desktop"
                      ? "bg-white/15 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    viewport === "mobile"
                      ? "bg-white/15 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" /> Mobile
                </button>
              </div>
            </div>
          </div>

          {/* 5 Email Options */}
          {MAIL_DESIGNS.map((design) => {
            const html = renderMailDesignHtml(design.id, kind, "Sourav");
            return (
              <section
                key={design.id}
                className="rounded-3xl border border-white/15 bg-[#0c1117] p-5 sm:p-7 space-y-5 shadow-xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-zinc-200">
                        Option {design.num}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                        {design.badge}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-lg sm:text-xl font-black text-white">
                      {design.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
                      {design.summary}
                    </p>
                  </div>
                </div>

                <div className="flex justify-center overflow-x-auto rounded-2xl border border-white/10 bg-[#05070a] p-3 sm:p-5">
                  <iframe
                    title={`${design.name} (${kind})`}
                    srcDoc={html}
                    style={{
                      width: viewport === "mobile" ? "390px" : "660px",
                      height: viewport === "mobile" ? "1420px" : "1040px",
                    }}
                    className="rounded-xl border border-white/10 bg-transparent transition-all duration-300"
                  />
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </PageShell>
  );
}
