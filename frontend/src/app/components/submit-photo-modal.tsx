"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, LogIn, ShieldCheck, Trophy, Upload, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  compressGalleryImage,
  fetchRunnerRegistrationOptions,
  formatFileSize,
  GALLERY_UPLOAD_CATEGORIES,
  submitGalleryPhotoApi,
  type GalleryUploadCategory,
  type RunnerRegistrationOption,
} from "../../lib/gallery-upload";

export type SubmitPhotoModalProps = {
  onClose: () => void;
  onSubmitted?: () => void;
  defaultRegistrationId?: string | null;
  redirectAfterSignIn?: string;
  showDashboardLink?: boolean;
};

export function SubmitPhotoModal({
  onClose,
  onSubmitted,
  defaultRegistrationId = null,
  redirectAfterSignIn = "/gallery",
  showDashboardLink = true,
}: SubmitPhotoModalProps) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();

  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GalleryUploadCategory>("Awards");
  const [registrationId, setRegistrationId] = useState<string>(defaultRegistrationId ?? "");
  const [eventLabel, setEventLabel] = useState("");
  const [location, setLocation] = useState("");
  const [consentGranted, setConsentGranted] = useState(false);

  const [registrations, setRegistrations] = useState<RunnerRegistrationOption[]>([]);
  const [loadingRegs, setLoadingRegs] = useState(false);

  const [preview, setPreview] = useState<string | null>(null);
  const [compressedBytes, setCompressedBytes] = useState<number>(0);
  const [compressing, setCompressing] = useState(false);

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [doneVerified, setDoneVerified] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  // Pre-fill name from Clerk profile
  useEffect(() => {
    if (!user) return;
    setName((prev) => prev || user.fullName || user.firstName || "");
  }, [user]);

  // Load runner registrations so they can tag their event & earn the Verified Finisher badge
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    setLoadingRegs(true);
    void (async () => {
      try {
        const token = await getToken();
        if (!token || cancelled) return;
        const rows = await fetchRunnerRegistrationOptions(token);
        if (cancelled) return;
        setRegistrations(rows);

        const preferred =
          (defaultRegistrationId && rows.find((r) => r.id === defaultRegistrationId)) ||
          rows.find((r) => r.verified) ||
          rows[0];
        if (preferred) {
          setRegistrationId((prev) => prev || preferred.id);
          setEventLabel((prev) => prev || preferred.eventTitle);
          if (preferred.city) {
            setLocation((prev) => prev || preferred.city || "");
          }
        }
      } catch {
        // Non-blocking: user can still type event name manually
      } finally {
        if (!cancelled) setLoadingRegs(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, getToken, defaultRegistrationId]);

  const handleRegistrationChange = useCallback(
    (nextId: string) => {
      setRegistrationId(nextId);
      const match = registrations.find((r) => r.id === nextId);
      if (match) {
        setEventLabel(match.eventTitle);
        if (match.city && !location.trim()) {
          setLocation(match.city);
        }
      }
    },
    [registrations, location],
  );

  const handleFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const result = await compressGalleryImage(file);
      setPreview(result.dataUrl);
      setCompressedBytes(result.approxBytes);
    } catch (err) {
      setPreview(null);
      setCompressedBytes(0);
      setError(err instanceof Error ? err.message : "Could not process image.");
    } finally {
      setCompressing(false);
    }
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");

      const trimmedTitle = title.trim();
      const trimmedName = name.trim();
      if (trimmedName.length < 2) {
        setError("Please enter your display name (at least 2 characters).");
        return;
      }
      if (trimmedTitle.length < 2) {
        setError("Please enter a short caption or title for your photo.");
        return;
      }
      if (!preview) {
        setError("Please select a photo to upload.");
        return;
      }
      if (!consentGranted) {
        setError("Please confirm permission to display this photo in the gallery.");
        return;
      }

      setSubmitting(true);
      try {
        const token = await getToken();
        if (!token) {
          throw new Error("Your session expired. Please sign in again.");
        }
        const res = await submitGalleryPhotoApi(token, {
          file: preview,
          name: trimmedName,
          title: trimmedTitle,
          category,
          registrationId: registrationId || null,
          eventLabel: eventLabel.trim() || null,
          location: location.trim() || null,
          consentGranted: true,
        });
        setDoneVerified(Boolean(res.data?.isVerifiedFinisher));
        setDone(true);
        onSubmitted?.();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Submission failed. Please try again.");
      } finally {
        setSubmitting(false);
      }
    },
    [title, name, preview, consentGranted, getToken, category, registrationId, eventLabel, location, onSubmitted],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, submitting]);

  const selectedReg = registrations.find((r) => r.id === registrationId);

  return (
    <motion.div
      role="dialog"
      aria-modal
      aria-label="Submit your finisher photo"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
        onClick={submitting ? undefined : onClose}
      />
      <motion.div
        className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#90aead]/25 bg-[#172c34] shadow-2xl"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: "spring", stiffness: 360, damping: 32 }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display font-black text-base sm:text-lg uppercase tracking-tight text-white">
            {done ? "Photo Submitted!" : "Upload to Runners Hub"}
          </h2>
          <button
            type="button"
            aria-label="Close"
            disabled={submitting}
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full text-[#90aead] hover:bg-white/10 hover:text-white transition disabled:opacity-40 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!isLoaded ? (
          <div className="flex items-center justify-center py-16 text-[#90aead]">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : !isSignedIn ? (
          <div className="flex flex-col items-center gap-4 px-6 py-12 text-center text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#e64833]/40 bg-[#e64833]/15 text-[#e64833]">
              <LogIn className="h-8 w-8" strokeWidth={2} />
            </div>
            <h3 className="font-display font-black text-xl uppercase tracking-tight text-[#fbe9d0]">
              Sign In To Upload
            </h3>
            <p className="max-w-sm text-sm text-[#90aead] font-medium leading-relaxed">
              Sign in with your RunnerUp account to upload medal selfies and finisher moments, track review status, and earn the{" "}
              <span className="text-emerald-300 font-bold">Verified Finisher</span> badge.
            </p>
            <div className="mt-2 flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Link
                href={`/sign-in?redirect_url=${encodeURIComponent(redirectAfterSignIn)}`}
                className="neon-btn-blue inline-flex items-center justify-center gap-2 rounded-full px-8 py-3 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg"
              >
                <LogIn className="h-4 w-4" />
                Sign In &amp; Upload
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-white/15 bg-white/5 px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : done ? (
          <div className="flex flex-col items-center gap-4 px-6 py-10 text-center text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <Trophy className="h-8 w-8" strokeWidth={2} />
            </div>
            <p className="font-display font-black text-2xl uppercase tracking-tight text-[#fbe9d0]">
              Thank You Runner!
            </p>
            {doneVerified ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-[0.7rem] font-bold uppercase tracking-wider text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Tagged as Verified Finisher
              </span>
            ) : null}
            <p className="max-w-sm text-sm text-[#90aead] font-medium leading-relaxed">
              Your photo is in our moderation queue. Once approved, it goes live on <strong className="text-white">Runners Hub</strong> and we&apos;ll email you a link to share.
            </p>
            <div className="mt-2 flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
              {showDashboardLink ? (
                <Link
                  href="/dashboard?tab=gallery"
                  onClick={onClose}
                  className="neon-btn-blue inline-flex items-center justify-center rounded-full px-7 py-3 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg"
                >
                  Track In My Photos
                </Link>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className={`${
                  showDashboardLink
                    ? "rounded-full border border-white/15 bg-white/5 px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-200 hover:bg-white/10"
                    : "neon-btn-blue rounded-full px-8 py-3 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg"
                } cursor-pointer`}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 overflow-y-auto px-6 py-5 text-white">
            {error ? (
              <p className="rounded-xl bg-rose-500/20 border border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-rose-200">
                {error}
              </p>
            ) : null}

            {/* Strict photo guideline banner */}
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 leading-relaxed">
              <p className="font-black uppercase tracking-wider text-amber-300 text-[0.7rem]">
                Real Photos Only — Not Activity Proof
              </p>
              <p className="mt-1 text-amber-100/90">
                Upload your <strong className="text-white">actual running photo or medal selfie</strong> (finish line smile, group run, medal unboxing).{" "}
                <strong className="text-rose-300">Do NOT upload Strava, Nike, Garmin, or GPS screenshots.</strong>
              </p>
              <p className="mt-1.5 text-[0.7rem] text-amber-200/80">
                Need to submit run proof for verification?{" "}
                <Link
                  href="/dashboard?tab=active"
                  onClick={onClose}
                  className="font-bold text-white underline hover:text-[#e64833]"
                >
                  Submit Activity Proof on Dashboard →
                </Link>
              </p>
            </div>

            {/* Photo picker */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#90aead]">
                Photo <span className="text-[#e64833]">*</span>
              </label>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={compressing}
                className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition cursor-pointer ${
                  preview
                    ? "border-[#e64833]/50 bg-[#e64833]/10"
                    : "border-white/15 bg-white/[0.03] hover:border-[#90aead]/40"
                }`}
              >
                {compressing ? (
                  <div className="flex flex-col items-center gap-2 py-4">
                    <Loader2 className="h-7 w-7 animate-spin text-[#e64833]" />
                    <p className="text-xs font-semibold text-[#90aead]">Optimizing photo for fast upload...</p>
                  </div>
                ) : preview ? (
                  <div className="w-full space-y-2">
                    <div className="relative mx-auto aspect-[4/3] w-full max-w-xs overflow-hidden rounded-xl bg-black/40">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img alt="Preview" src={preview} className="h-full w-full object-cover" />
                    </div>
                    <p className="text-[0.7rem] font-semibold text-emerald-300 flex items-center justify-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ready ({formatFileSize(compressedBytes)} optimized)
                    </p>
                  </div>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-[#e64833]" strokeWidth={1.5} />
                    <p className="text-sm font-bold text-white">Tap to upload your running or medal photo</p>
                    <p className="text-xs text-[#90aead]">Real photo only (no app screenshots) · max 20 MB</p>
                  </>
                )}
              </button>
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
                className="hidden"
                onChange={(e) => void handleFile(e)}
              />
              {preview ? (
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    setCompressedBytes(0);
                    setError("");
                    if (inputRef.current) inputRef.current.value = "";
                  }}
                  className="mt-2 text-xs text-[#e64833] hover:underline cursor-pointer"
                >
                  Remove and choose another
                </button>
              ) : null}
            </div>

            {/* Name + Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#90aead]">
                  Display name <span className="text-[#e64833]">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Arjun Singh"
                  className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-[#e64833] focus:ring-2 focus:ring-[#e64833]/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#90aead]">
                  Category <span className="text-[#e64833]">*</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as GalleryUploadCategory)}
                  className="w-full rounded-xl border border-white/15 bg-[#102026] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#e64833] focus:ring-2 focus:ring-[#e64833]/20"
                >
                  {GALLERY_UPLOAD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#90aead]">
                Title / caption <span className="text-[#e64833]">*</span>
              </label>
              <input
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Unboxed my first 10K finisher medal!"
                className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-[#e64833] focus:ring-2 focus:ring-[#e64833]/20"
              />
            </div>

            {/* Registration Link (for Verified Finisher badge) */}
            {registrations.length > 0 ? (
              <div>
                <label className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#90aead]">
                  <span>Link your race registration</span>
                  {selectedReg?.verified ? (
                    <span className="inline-flex items-center gap-1 text-[0.65rem] text-emerald-300 normal-case tracking-normal">
                      <ShieldCheck className="h-3 w-3" /> Verified Finisher badge
                    </span>
                  ) : null}
                </label>
                <select
                  value={registrationId}
                  onChange={(e) => handleRegistrationChange(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#102026] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#e64833] focus:ring-2 focus:ring-[#e64833]/20"
                >
                  <option value="">General community moment (no event link)</option>
                  {registrations.map((reg) => (
                    <option key={reg.id} value={reg.id}>
                      {reg.eventTitle} · {reg.distance} (#{reg.bibNumber})
                      {reg.verified ? " ✓" : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : loadingRegs ? (
              <p className="text-[0.7rem] text-[#90aead] flex items-center gap-1.5">
                <Loader2 className="h-3 w-3 animate-spin" /> Loading your registrations...
              </p>
            ) : null}

            {/* Event & Location */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#90aead]">
                  Event name
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={eventLabel}
                  onChange={(e) => setEventLabel(e.target.value)}
                  placeholder="e.g. Kinetic Run 2026"
                  className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-[#e64833] focus:ring-2 focus:ring-[#e64833]/20"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#90aead]">
                  City / location
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Pune"
                  className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-[#e64833] focus:ring-2 focus:ring-[#e64833]/20"
                />
              </div>
            </div>

            {/* Public display & social consent */}
            <label className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => setConsentGranted(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#e64833]"
              />
              <span className="leading-relaxed">
                I confirm this is a <strong className="text-white">real running or medal photo</strong> (not an activity proof / GPS screenshot) and allow RunnerUp to feature it on <strong className="text-white">Runners Hub</strong> and social media.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting || compressing}
              className="neon-btn-blue mt-1 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-xl cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                "Submit for verification"
              )}
            </button>

            <p className="text-center text-[0.68rem] text-[#90aead]">
              Reviewed within 24 hours before appearing on the public gallery wall.
            </p>
          </form>
        )}
      </motion.div>
    </motion.div>
  );
}
