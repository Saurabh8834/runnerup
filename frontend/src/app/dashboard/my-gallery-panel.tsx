"use client";

import { useAuth } from "@clerk/nextjs";
import { AnimatePresence } from "framer-motion";
import {
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  deleteMyGalleryPhoto,
  fetchMyGallerySubmissions,
  type MyGallerySubmission,
} from "../../lib/gallery-upload";
import { SubmitPhotoModal } from "../components/submit-photo-modal";

export function MyGalleryPanel({
  defaultRegistrationId = null,
}: {
  defaultRegistrationId?: string | null;
}) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [items, setItems] = useState<MyGallerySubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const load = useCallback(async () => {
    if (!isLoaded || !isSignedIn) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) return;
      const rows = await fetchMyGallerySubmissions(token);
      setItems(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your gallery photos.");
    } finally {
      setLoading(false);
    }
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDelete = useCallback(
    async (item: MyGallerySubmission) => {
      if (!window.confirm(`Delete "${item.title}" from your gallery submissions?`)) return;
      setBusyId(item.id);
      setError(null);
      try {
        const token = await getToken();
        if (!token) throw new Error("Session expired. Please sign in again.");
        await deleteMyGalleryPhoto(token, item.id);
        setItems((prev) => prev.filter((row) => row.id !== item.id));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not delete photo.");
      } finally {
        setBusyId(null);
      }
    },
    [getToken],
  );

  const counts = {
    approved: items.filter((i) => i.status === "APPROVED" && i.published).length,
    pending: items.filter((i) => i.status === "PENDING").length,
    rejected: items.filter((i) => i.status === "REJECTED").length,
  };

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="rounded-3xl sm:rounded-[28px] border border-[#90aead]/30 bg-gradient-to-b from-[#244855]/30 via-[#172c34]/60 to-[#14242a] p-5 sm:p-8 backdrop-blur-3xl shadow-[inset_0_1px_1px_rgba(144,174,173,0.25),0_25px_60px_rgba(0,0,0,0.65)] flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e64833]/20 border border-[#e64833]/40 px-3 py-1 text-[0.65rem] sm:text-xs font-black uppercase tracking-wider text-[#fbe9d0]">
            <Camera className="h-3.5 w-3.5 text-[#e64833]" />
            Runners Hub · My Photos
          </span>
          <h2 className="mt-2.5 font-display font-black text-xl sm:text-3xl uppercase tracking-tight text-white">
            Your Medal &amp; Running Photos
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed font-medium">
            Upload real photos of you running, crossing the finish line, or holding your medal. Approved photos appear on{" "}
            <Link href="/gallery" className="text-[#fbe9d0] underline hover:text-[#e64833]">
              Runners Hub
            </Link>{" "}
            with a Verified Finisher badge. <span className="text-amber-300 font-semibold">Please do not upload Strava/GPS activity proof here</span> — submit proofs under <span className="text-white font-semibold">My Registered Events</span>.
          </p>
          {items.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2 text-[0.7rem] font-bold">
              <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-emerald-300">
                {counts.approved} Live
              </span>
              <span className="rounded-full bg-amber-500/15 border border-amber-400/30 px-2.5 py-0.5 text-amber-300">
                {counts.pending} Pending
              </span>
              {counts.rejected > 0 ? (
                <span className="rounded-full bg-rose-500/15 border border-rose-400/30 px-2.5 py-0.5 text-rose-300">
                  {counts.rejected} Needs Changes
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowUpload(true)}
            className="neon-btn-blue inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Upload Photo
          </button>
          <Link
            href="/gallery"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-xs font-bold uppercase tracking-wider text-slate-200 hover:bg-white/10 transition"
          >
            View Runners Hub
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {error ? (
        <p className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-semibold text-rose-200">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-3xl border border-white/10 bg-white/[0.03] py-16 text-sm text-slate-300">
          <Loader2 className="h-5 w-5 animate-spin text-[#e64833]" />
          Loading your photos...
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[28px] border border-white/15 bg-white/[0.04] p-10 sm:p-14 text-center backdrop-blur-3xl">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.08] text-[#e64833] border border-white/10">
            <Camera className="h-8 w-8" />
          </span>
          <h3 className="mt-4 font-display font-black text-lg sm:text-xl uppercase tracking-tight text-white">
            No Photos Uploaded Yet
          </h3>
          <p className="mt-2 max-w-md text-xs sm:text-sm text-slate-300 font-medium">
            Got your medal or crushed a morning run? Share a real photo of you running or holding your medal (no GPS screenshots) to inspire runners across India.
          </p>
          <button
            type="button"
            onClick={() => setShowUpload(true)}
            className="neon-btn-blue mt-5 inline-flex items-center gap-2 rounded-full px-7 py-3 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Upload Your First Photo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {items.map((item) => {
            const isApproved = item.status === "APPROVED" && item.published;
            const isRejected = item.status === "REJECTED";
            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#172c34]/80 shadow-xl backdrop-blur-xl"
              >
                <div className="relative aspect-[4/3] w-full bg-[#102026]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    {isApproved ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/85 border border-emerald-400/40 px-2.5 py-0.5 text-[0.65rem] font-black uppercase tracking-wider text-emerald-300 backdrop-blur-md">
                        <CheckCircle2 className="h-3 w-3" /> Live
                      </span>
                    ) : isRejected ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-950/85 border border-rose-400/40 px-2.5 py-0.5 text-[0.65rem] font-black uppercase tracking-wider text-rose-300 backdrop-blur-md">
                        <XCircle className="h-3 w-3" /> Rejected
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-950/85 border border-amber-400/40 px-2.5 py-0.5 text-[0.65rem] font-black uppercase tracking-wider text-amber-300 backdrop-blur-md">
                        <Clock className="h-3 w-3" /> Pending Review
                      </span>
                    )}
                    {item.isVerifiedFinisher ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/70 border border-emerald-400/40 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-emerald-300 backdrop-blur-md">
                        <ShieldCheck className="h-3 w-3" /> Verified
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display font-black text-sm uppercase tracking-tight text-white truncate">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#90aead] truncate">
                        {item.category}
                        {item.eventLabel ? ` · ${item.eventLabel}` : ""}
                      </p>
                      {item.location || item.dateLabel ? (
                        <p className="mt-0.5 text-[0.7rem] text-slate-400 truncate">
                          {[item.location, item.dateLabel].filter(Boolean).join(" · ")}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {isRejected && item.reviewNote ? (
                    <p className="mt-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[0.7rem] text-rose-200 leading-relaxed">
                      <span className="font-bold">Moderator note:</span> {item.reviewNote}
                    </p>
                  ) : null}

                  <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-white/10">
                    {isApproved ? (
                      <Link
                        href="/gallery"
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 hover:underline"
                      >
                        View on Wall <ExternalLink className="h-3 w-3" />
                      </Link>
                    ) : (
                      <span className="text-[0.7rem] text-slate-400">
                        {isRejected ? "You can delete & re-upload" : "Usually reviewed within 24h"}
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleDelete(item)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[0.7rem] font-bold text-rose-300 hover:bg-rose-500/15 hover:border-rose-400/40 transition disabled:opacity-50 cursor-pointer"
                    >
                      {busyId === item.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {showUpload ? (
          <SubmitPhotoModal
            defaultRegistrationId={defaultRegistrationId}
            redirectAfterSignIn="/dashboard?tab=gallery"
            showDashboardLink={false}
            onClose={() => setShowUpload(false)}
            onSubmitted={() => void load()}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
