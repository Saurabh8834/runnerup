"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import { authHeaders, getApiUrl } from "../../../lib/api";
import { adminFetch, getFastAdminToken } from "../../../lib/admin-api";
import { AdminEmpty, AdminPageHeader, AdminPanel } from "../ui";
import { validateMediaForm, validateReviewForm } from "../../../lib/validation";
import { Check, X, Loader2, Image as ImageIcon, ShieldCheck, ZoomIn, Trash2 } from "lucide-react";
import { GALLERY_UPLOAD_CATEGORIES } from "../../../lib/gallery-upload";

type MediaRow = {
  id: string;
  title: string;
  imageUrl: string;
  category: string;
  location: string | null;
  eventLabel: string | null;
  dateLabel: string | null;
  meta: string | null;
  submittedBy: string | null;
  userId?: string | null;
  status?: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote?: string | null;
  isVerifiedFinisher?: boolean;
  consentGranted?: boolean;
  user?: { name: string | null; email: string | null } | null;
  sortOrder: number;
  published: boolean;
  showInGallery: boolean;
  showOnHomeMoments: boolean;
};

function resolveMediaStatus(item: MediaRow): "PENDING" | "APPROVED" | "REJECTED" {
  if (item.status === "PENDING" || item.status === "APPROVED" || item.status === "REJECTED") {
    return item.status;
  }
  if (item.published) return "APPROVED";
  if (item.submittedBy && item.meta) return "REJECTED";
  if (item.submittedBy) return "PENDING";
  return "APPROVED";
}

type TestimonialRow = {
  id: string;
  name: string;
  role: string;
  city: string | null;
  quote: string;
  rating: number;
  sortOrder: number;
  published: boolean;
  showOnHome: boolean;
};

const emptyMedia = {
  title: "",
  imageUrl: "/images/sunrise-finish.svg",
  category: "Community",
  location: "",
  eventLabel: "",
  dateLabel: "",
  meta: "",
  submittedBy: "",
  sortOrder: 0,
  published: true,
  showInGallery: true,
  showOnHomeMoments: false,
};

const emptyTestimonial = {
  name: "",
  role: "",
  city: "",
  quote: "",
  rating: 5,
  sortOrder: 0,
  published: true,
  showOnHome: true,
};

export default function AdminContentPage() {
  const { getToken, isSignedIn } = useAuth();
  const [tab, setTab] = useState<"submissions" | "media" | "reviews">("submissions");
  const [media, setMedia] = useState<MediaRow[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [mediaForm, setMediaForm] = useState(emptyMedia);
  const [reviewForm, setReviewForm] = useState(emptyTestimonial);
  const [busy, setBusy] = useState(false);
  const [rejectNote, setRejectNote] = useState<Record<string, string>>({});
  const [categoryOverride, setCategoryOverride] = useState<Record<string, string>>({});
  const [submissionFilter, setSubmissionFilter] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("PENDING");
  const [previewItem, setPreviewItem] = useState<MediaRow | null>(null);
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      const [m, t] = await Promise.all([
        adminFetch<{ data: MediaRow[] }>("/api/admin/content/media", token),
        adminFetch<{ data: TestimonialRow[] }>("/api/admin/content/testimonials", token),
      ]);
      setMedia(m.data);
      setTestimonials(t.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load content");
    }
  }, [getToken, isSignedIn]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createMedia() {
    setBusy(true);
    setInfo(null);
    setError(null);
    const mErrors = validateMediaForm({ title: mediaForm.title, imageUrl: mediaForm.imageUrl, category: mediaForm.category, location: mediaForm.location });
    if (Object.keys(mErrors).length > 0) {
      setError(Object.values(mErrors)[0]);
      setBusy(false);
      return;
    }
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      await adminFetch("/api/admin/content/media", token, {
        method: "POST",
        body: JSON.stringify({
          ...mediaForm,
          location: mediaForm.location || null,
          eventLabel: mediaForm.eventLabel || null,
          dateLabel: mediaForm.dateLabel || null,
          meta: mediaForm.meta || null,
        }),
      });
      setMediaForm(emptyMedia);
      setInfo("Photo added. Toggle Gallery / Home Moments as needed.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function patchMedia(id: string, data: Partial<MediaRow>) {
    setBusy(true);
    setError(null);
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      await adminFetch(`/api/admin/content/media/${id}`, token, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeMedia(id: string) {
    if (!window.confirm("Delete this photo?")) return;
    setBusy(true);
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      await adminFetch(`/api/admin/content/media/${id}`, token, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function createReview() {
    setBusy(true);
    setInfo(null);
    setError(null);
    const rErrors = validateReviewForm({ name: reviewForm.name, role: reviewForm.role, quote: reviewForm.quote, rating: reviewForm.rating });
    if (Object.keys(rErrors).length > 0) {
      setError(Object.values(rErrors)[0]);
      setBusy(false);
      return;
    }
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      await adminFetch("/api/admin/content/testimonials", token, {
        method: "POST",
        body: JSON.stringify({
          ...reviewForm,
          city: reviewForm.city || null,
        }),
      });
      setReviewForm(emptyTestimonial);
      setInfo("Review added for homepage community section.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function patchReview(id: string, data: Partial<TestimonialRow>) {
    setBusy(true);
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      await adminFetch(`/api/admin/content/testimonials/${id}`, token, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function reviewSubmission(id: string, approved: boolean) {
    setReviewBusyId(id);
    setError(null);
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      const selectedCategory = categoryOverride[id];
      await adminFetch(`/api/admin/content/media/${id}/review`, token, {
        method: "POST",
        body: JSON.stringify({
          approved,
          note: approved ? null : (rejectNote[id] || null),
          ...(selectedCategory ? { category: selectedCategory } : {}),
        }),
      });
      setRejectNote((f) => ({ ...f, [id]: "" }));
      setInfo(approved ? "Photo approved and live in gallery (cache cleared + runner emailed if available)." : "Photo rejected.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review failed");
    } finally {
      setReviewBusyId(null);
    }
  }

  async function removeReview(id: string) {
    if (!window.confirm("Delete this review?")) return;
    setBusy(true);
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      await adminFetch(`/api/admin/content/testimonials/${id}`, token, {
        method: "DELETE",
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      <AdminPageHeader
        kicker="Site content"
        title="Homepage & gallery"
        description="Control Moments of glory photos, full gallery, and community reviews. Featured open events are set on Events (Featured checkbox)."
      />

      <div className="admin-actions flex-wrap gap-2">
        <button
          className={`btn ${tab === "submissions" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setTab("submissions")}
          type="button"
        >
          Submissions
          {media.filter((m) => (m.submittedBy || m.userId) && resolveMediaStatus(m) === "PENDING").length > 0 ? (
            <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-(--sage) px-1.5 text-[0.6rem] font-bold text-white">
              {media.filter((m) => (m.submittedBy || m.userId) && resolveMediaStatus(m) === "PENDING").length}
            </span>
          ) : null}
        </button>
        <button
          className={`btn ${tab === "media" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setTab("media")}
          type="button"
        >
          All photos
        </button>
        <button
          className={`btn ${tab === "reviews" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setTab("reviews")}
          type="button"
        >
          Reviews
        </button>
      </div>

      {error ? (
        <p className="admin-muted" style={{ color: "var(--danger)" }}>
          {error}
        </p>
      ) : null}
      {info ? <p className="admin-success">{info}</p> : null}

      {tab === "submissions" ? (
        (() => {
          const allSubs = media.filter((m) => m.submittedBy || m.userId);
          const counts = {
            PENDING: allSubs.filter((m) => resolveMediaStatus(m) === "PENDING").length,
            APPROVED: allSubs.filter((m) => resolveMediaStatus(m) === "APPROVED").length,
            REJECTED: allSubs.filter((m) => resolveMediaStatus(m) === "REJECTED").length,
            ALL: allSubs.length,
          };
          const filteredSubs =
            submissionFilter === "ALL"
              ? allSubs
              : allSubs.filter((m) => resolveMediaStatus(m) === submissionFilter);

          return (
            <AdminPanel
              title="Runner gallery submissions"
              subtitle="Inspect, categorize, and approve verified finisher photos for the public gallery"
            >
              <div className="mb-4 flex flex-wrap gap-2">
                {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setSubmissionFilter(statusKey)}
                    className={`btn h-8 px-3 text-xs cursor-pointer ${
                      submissionFilter === statusKey ? "btn-primary" : "btn-secondary"
                    }`}
                  >
                    {statusKey === "ALL"
                      ? "All"
                      : statusKey === "PENDING"
                        ? "Pending"
                        : statusKey === "APPROVED"
                          ? "Approved"
                          : "Rejected"}{" "}
                    ({counts[statusKey]})
                  </button>
                ))}
              </div>

              {filteredSubs.length === 0 ? (
                <AdminEmpty>
                  {submissionFilter === "PENDING"
                    ? "No pending runner submissions. All caught up!"
                    : "No submissions match this filter."}
                </AdminEmpty>
              ) : (
                <div className="space-y-3">
                  {filteredSubs.map((item) => {
                    const status = resolveMediaStatus(item);
                    const isPending = status === "PENDING";
                    const isRejected = status === "REJECTED";
                    const isApproved = status === "APPROVED";
                    const noteText = item.reviewNote ?? (isRejected ? item.meta : null);
                    const canRenderImg =
                      item.imageUrl.startsWith("http") ||
                      item.imageUrl.startsWith("/images/") ||
                      item.imageUrl.startsWith("/uploads/");

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-3 rounded-xl border border-(--line) bg-(--panel) p-4 sm:flex-row sm:items-start"
                      >
                        <button
                          type="button"
                          onClick={() => canRenderImg && setPreviewItem(item)}
                          className="group relative h-28 w-full shrink-0 overflow-hidden rounded-lg bg-(--panel-soft) sm:h-28 sm:w-36 cursor-pointer"
                          title="Click to inspect full photo"
                        >
                          {canRenderImg ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                alt={item.title}
                                src={item.imageUrl}
                                className="h-full w-full object-cover transition group-hover:scale-105"
                              />
                              <span className="absolute right-1.5 bottom-1.5 rounded-full bg-black/65 p-1 text-white opacity-80 group-hover:opacity-100">
                                <ZoomIn className="h-3.5 w-3.5" />
                              </span>
                            </>
                          ) : (
                            <div className="flex h-full items-center justify-center text-(--muted-soft)">
                              <ImageIcon className="h-6 w-6" />
                            </div>
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-bold text-(--foreground)">{item.title}</p>
                                {item.isVerifiedFinisher ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[0.65rem] font-bold text-emerald-600 dark:text-emerald-300">
                                    <ShieldCheck className="h-3 w-3" /> Verified Finisher
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-xs text-(--muted)">
                                by {item.submittedBy || item.user?.name || "Runner"}
                                {item.user?.email ? ` (${item.user.email})` : ""}
                              </p>
                              <p className="mt-1 text-xs text-(--muted-soft)">
                                {[item.category, item.eventLabel, item.location, item.dateLabel]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 text-[0.65rem] ${
                                isApproved ? "badge badge-sage" : isRejected ? "badge badge-danger" : "badge badge-warn"
                              }`}
                            >
                              {isApproved ? "Approved" : isRejected ? "Rejected" : "Pending"}
                            </span>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <select
                              className="input h-8 w-auto text-xs"
                              value={categoryOverride[item.id] ?? item.category}
                              onChange={(e) =>
                                setCategoryOverride((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                            >
                              {GALLERY_UPLOAD_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>

                            {isPending || isRejected ? (
                              <button
                                className="btn btn-primary h-8 px-3 text-xs cursor-pointer"
                                disabled={reviewBusyId === item.id}
                                onClick={() => void reviewSubmission(item.id, true)}
                                type="button"
                              >
                                {reviewBusyId === item.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Check className="h-3 w-3" />
                                )}
                                {isRejected ? "Re-approve" : "Approve"}
                              </button>
                            ) : null}

                            {isPending || isApproved ? (
                              <div className="flex flex-1 flex-wrap items-center gap-2 sm:flex-nowrap">
                                <input
                                  className="input h-8 min-w-[160px] flex-1 text-xs"
                                  onChange={(e) =>
                                    setRejectNote((f) => ({ ...f, [item.id]: e.target.value }))
                                  }
                                  placeholder="Rejection reason (optional)"
                                  value={rejectNote[item.id] ?? ""}
                                />
                                <button
                                  className="btn btn-ghost h-8 px-2.5 text-[0.68rem] whitespace-nowrap cursor-pointer"
                                  onClick={() =>
                                    setRejectNote((f) => ({
                                      ...f,
                                      [item.id]:
                                        "Activity proof screenshot detected — please upload a real running or medal photo on Runners Hub (submit proofs in My Registered Events).",
                                    }))
                                  }
                                  title="Fill reason for activity proof screenshots"
                                  type="button"
                                >
                                  Activity proof?
                                </button>
                                <button
                                  className="btn btn-secondary h-8 px-3 text-xs cursor-pointer"
                                  disabled={reviewBusyId === item.id}
                                  onClick={() => void reviewSubmission(item.id, false)}
                                  type="button"
                                >
                                  {reviewBusyId === item.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <X className="h-3 w-3" />
                                  )}
                                  Reject
                                </button>
                              </div>
                            ) : null}

                            {isApproved ? (
                              <button
                                className="btn btn-ghost h-8 px-2.5 text-xs cursor-pointer"
                                disabled={busy}
                                onClick={() =>
                                  void patchMedia(item.id, {
                                    showOnHomeMoments: !item.showOnHomeMoments,
                                  })
                                }
                                type="button"
                              >
                                Home: {item.showOnHomeMoments ? "On" : "Off"}
                              </button>
                            ) : null}

                            <button
                              className="btn btn-ghost h-8 px-2 text-xs text-(--danger) cursor-pointer"
                              disabled={busy}
                              onClick={() => void removeMedia(item.id)}
                              title="Delete submission & file"
                              type="button"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {isRejected && noteText ? (
                            <p className="mt-2 text-xs text-(--danger)">Note: {noteText}</p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </AdminPanel>
          );
        })()
      ) : tab === "media" ? (
        <>
          <AdminPanel title="Add photo" subtitle="Upload from device or paste a URL">
            <div className="admin-form-grid is-2">
              {/* File upload for image */}
              <div className="col-span-full space-y-1.5">
                <span className="field-label">Upload photo</span>
                <div className="flex items-start gap-3">
                  <input
                    accept="image/png,image/jpeg,image/webp,image/avif"
                    className="input cursor-pointer py-2 file:mr-3 file:rounded-full file:border-0 file:bg-(--sage) file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white block w-full"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!file.type.startsWith("image/")) {
                        alert("Only image files are allowed (PNG, JPEG, WebP, AVIF).");
                        return;
                      }
                      if (file.size > 10 * 1024 * 1024) {
                        alert("Image must be under 10 MB.");
                        return;
                      }
                      try {
                        const token = await getFastAdminToken(getToken, isSignedIn);
                        const reader = new FileReader();
                        reader.onload = async () => {
                          const base64 = reader.result as string;
                          const res = await fetch(getApiUrl("/api/uploads/image"), {
                            method: "POST",
                            headers: authHeaders(token),
                            body: JSON.stringify({ file: base64, folder: "runnerup/admin" }),
                          });
                          if (!res.ok) { alert("Upload failed. Try again."); return; }
                          const json = await res.json();
                          setMediaForm((f) => ({ ...f, imageUrl: json.data.url }));
                        };
                        reader.readAsDataURL(file);
                      } catch { alert("Upload failed. Check connection."); }
                    }}
                    type="file"
                  />
                  {mediaForm.imageUrl && !mediaForm.imageUrl.startsWith("/images/") && (
                    <button
                      className="btn btn-secondary h-9 w-9 shrink-0 flex items-center justify-center p-0 text-sm"
                      onClick={() => setMediaForm((f) => ({ ...f, imageUrl: "" }))}
                      title="Remove image"
                      type="button"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <p className="text-[0.65rem] text-[var(--muted)]">PNG, JPEG, WebP or AVIF · max 10 MB · or enter a URL below.</p>
                {mediaForm.imageUrl && !mediaForm.imageUrl.startsWith("/images/") && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img alt="Preview" src={mediaForm.imageUrl} className="mt-1 h-12 w-auto max-w-full rounded-lg object-cover" />
                )}
              </div>
              {(
                [
                  ["title", "Title"],
                  ["imageUrl", "Image URL"],
                  ["category", "Category"],
                  ["meta", "Card subtitle / meta"],
                  ["eventLabel", "Event label"],
                  ["location", "Location"],
                  ["dateLabel", "Date label"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block">
                  <span className="field-label">{label}</span>
                  <input
                    className="input"
                    value={mediaForm[key]}
                    onChange={(e) =>
                      setMediaForm((f) => ({ ...f, [key]: e.target.value }))
                    }
                  />
                </label>
              ))}
              <label className="block">
                <span className="field-label">Sort order</span>
                <input
                  className="input"
                  type="number"
                  value={mediaForm.sortOrder}
                  onChange={(e) =>
                    setMediaForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 0 }))
                  }
                />
              </label>
              <div className="span-2 flex flex-wrap gap-4 text-sm">
                {(
                  [
                    ["published", "Published"],
                    ["showInGallery", "Show in gallery"],
                    ["showOnHomeMoments", "Show on home Moments"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={mediaForm[key]}
                      onChange={(e) =>
                        setMediaForm((f) => ({ ...f, [key]: e.target.checked }))
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
              <div className="span-2">
                <button
                  className="btn btn-primary"
                  disabled={busy || !mediaForm.title || !mediaForm.imageUrl}
                  onClick={() => void createMedia()}
                  type="button"
                >
                  Add photo
                </button>
              </div>
            </div>
          </AdminPanel>

          <div className="table-wrap table-scroll">
            {media.length === 0 ? (
              <div className="admin-panel-pad">
                <AdminEmpty>No photos yet.</AdminEmpty>
              </div>
            ) : (
              <table className="table-clean min-w-[900px]">
                <thead>
                  <tr>
                    {["Preview", "Title", "Submitted by", "Gallery", "Home", "Published", "Actions"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {media.map((row) => (
                    <tr key={row.id}>
                      <td>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          alt={`Gallery image: ${row.title || "Running event photo"}`}
                          src={row.imageUrl}
                          className="h-12 w-16 rounded-md object-cover"
                        />
                      </td>
                      <td className="strong">
                        <div>{row.title}</div>
                        <div className="admin-muted text-xs">{row.category}</div>
                      </td>
                      <td className="text-xs text-[var(--muted)]">
                        {row.submittedBy ?? <span className="italic opacity-40">Admin</span>}
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost h-8 px-2 text-xs"
                          disabled={busy}
                          type="button"
                          onClick={() =>
                            void patchMedia(row.id, { showInGallery: !row.showInGallery })
                          }
                        >
                          {row.showInGallery ? "On" : "Off"}
                        </button>
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost h-8 px-2 text-xs"
                          disabled={busy}
                          type="button"
                          onClick={() =>
                            void patchMedia(row.id, {
                              showOnHomeMoments: !row.showOnHomeMoments,
                            })
                          }
                        >
                          {row.showOnHomeMoments ? "On" : "Off"}
                        </button>
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost h-8 px-2 text-xs"
                          disabled={busy}
                          type="button"
                          onClick={() =>
                            void patchMedia(row.id, { published: !row.published })
                          }
                        >
                          {row.published ? "Live" : "Hidden"}
                        </button>
                      </td>
                      <td>
                        <button
                          className="btn btn-secondary h-8 px-2 text-xs"
                          disabled={busy}
                          type="button"
                          onClick={() => void removeMedia(row.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <>
          <AdminPanel title="Add community review" subtitle="Shows in homepage Experiences section">
            <div className="admin-form-grid is-2">
              <label className="block">
                <span className="field-label">Name</span>
                <input
                  className="input"
                  value={reviewForm.name}
                  onChange={(e) => setReviewForm((f) => ({ ...f, name: e.target.value }))}
                />
              </label>
              <label className="block">
                <span className="field-label">Role</span>
                <input
                  className="input"
                  value={reviewForm.role}
                  onChange={(e) => setReviewForm((f) => ({ ...f, role: e.target.value }))}
                  placeholder="10 km finisher"
                />
              </label>
              <label className="block">
                <span className="field-label">City</span>
                <input
                  className="input"
                  value={reviewForm.city}
                  onChange={(e) => setReviewForm((f) => ({ ...f, city: e.target.value }))}
                />
              </label>
              <label className="block">
                <span className="field-label">Rating (1–5)</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={5}
                  value={reviewForm.rating}
                  onChange={(e) =>
                    setReviewForm((f) => ({ ...f, rating: Number(e.target.value) || 5 }))
                  }
                />
              </label>
              <label className="block span-2">
                <span className="field-label">Quote</span>
                <textarea
                  className="input min-h-[5rem] py-2"
                  value={reviewForm.quote}
                  onChange={(e) => setReviewForm((f) => ({ ...f, quote: e.target.value }))}
                />
              </label>
              <div className="span-2 flex flex-wrap gap-4 text-sm">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={reviewForm.published}
                    onChange={(e) =>
                      setReviewForm((f) => ({ ...f, published: e.target.checked }))
                    }
                  />
                  Published
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={reviewForm.showOnHome}
                    onChange={(e) =>
                      setReviewForm((f) => ({ ...f, showOnHome: e.target.checked }))
                    }
                  />
                  Show on home
                </label>
              </div>
              <div className="span-2">
                <button
                  className="btn btn-primary"
                  disabled={busy || !reviewForm.name || !reviewForm.quote}
                  onClick={() => void createReview()}
                  type="button"
                >
                  Add review
                </button>
              </div>
            </div>
          </AdminPanel>

          <div className="table-wrap table-scroll">
            {testimonials.length === 0 ? (
              <div className="admin-panel-pad">
                <AdminEmpty>No reviews yet.</AdminEmpty>
              </div>
            ) : (
              <table className="table-clean min-w-[720px]">
                <thead>
                  <tr>
                    {["Name", "Quote", "Home", "Live", "Actions"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {testimonials.map((row) => (
                    <tr key={row.id}>
                      <td className="strong">
                        <div>{row.name}</div>
                        <div className="admin-muted text-xs">
                          {row.role}
                          {row.city ? ` · ${row.city}` : ""}
                        </div>
                      </td>
                      <td className="max-w-xs truncate text-sm">{row.quote}</td>
                      <td>
                        <button
                          className="btn btn-ghost h-8 px-2 text-xs"
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void patchReview(row.id, { showOnHome: !row.showOnHome })
                          }
                        >
                          {row.showOnHome ? "On" : "Off"}
                        </button>
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost h-8 px-2 text-xs"
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void patchReview(row.id, { published: !row.published })
                          }
                        >
                          {row.published ? "Live" : "Hidden"}
                        </button>
                      </td>
                      <td>
                        <button
                          className="btn btn-secondary h-8 px-2 text-xs"
                          type="button"
                          disabled={busy}
                          onClick={() => void removeReview(row.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {previewItem ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPreviewItem(null)}
          role="dialog"
          aria-modal
        >
          <div
            className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-slate-950 p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{previewItem.title}</p>
                <p className="truncate text-xs text-slate-400">
                  {[previewItem.submittedBy, previewItem.category, previewItem.eventLabel, previewItem.location]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-full bg-white/10 p-1.5 text-white hover:bg-white/20 cursor-pointer"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewItem.imageUrl}
              alt={previewItem.title}
              className="max-h-[75vh] w-full rounded-xl bg-black object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
