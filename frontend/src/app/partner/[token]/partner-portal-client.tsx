"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Check,
  Copy,
  Lock,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { readApiError, resilientFetch } from "../../../lib/api";

export type PartnerRow = {
  id: string;
  bibNumber: string;
  participantLabel: string;
  eventId: string;
  eventTitle: string;
  eventSlug: string;
  distance: string;
  activityType: string;
  amountPaidPaise: number;
  paymentStatus: "PAID" | "PENDING_PAYMENT";
  commissionRatePct: number;
  commissionPaise: number;
  attributionStatus: string;
  settledAt: string | null;
  settlementRef: string | null;
  attributionSource: string;
  createdAt: string;
};

export type EventBreakdown = {
  eventId: string;
  eventTitle: string;
  eventSlug: string;
  endsAt: string;
  eventStatus: string;
  isEventConcluded: boolean;
  paidCount: number;
  unpaidCount: number;
  grossPaidPaise: number;
  payableCommissionPaise: number;
  settledCommissionPaise: number;
  settledAt: string | null;
  settlementRef: string | null;
  settlementState: "LOCKED_UNTIL_EVENT_ENDS" | "READY_FOR_ONE_TIME_SETTLEMENT" | "SETTLED" | "NO_PAYOUT_DUE";
};

export type PartnerPortalData = {
  id: string;
  name: string;
  instagramHandle: string;
  code: string;
  portalToken: string;
  commissionRatePct: number;
  settlementMode: string;
  excludedEventSlugs?: string[];
  promoLink?: string;
  active: boolean;
  clickCount: number;
  checkoutOpenCount?: number;
  metrics: {
    totalStarted: number;
    checkoutOpenCount?: number;
    paidCount: number;
    unpaidCount: number;
    grossPaidPaise: number;
    payableCommissionPaise: number;
    settledCommissionPaise: number;
    totalCommissionPaise: number;
    conversionRatePct: number;
  };
  eventBreakdown: EventBreakdown[];
  rows: PartnerRow[];
};

function formatIst(iso?: string | null) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso)) + " IST";
}

function formatInr(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function PartnerPortalClient({
  token,
  initialData,
  initialNotFound = false,
  initialError = null,
}: {
  token: string;
  initialData: PartnerPortalData | null;
  initialNotFound?: boolean;
  initialError?: string | null;
}) {
  const [data, setData] = useState<PartnerPortalData | null>(initialData);
  const [loading, setLoading] = useState(!initialData && !initialNotFound);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notFoundError, setNotFoundError] = useState(initialNotFound);
  const [eventFilter, setEventFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "PAID" | "PENDING_PAYMENT">("all");
  const [copied, setCopied] = useState(false);

  const fetchPortalData = useCallback(async (): Promise<{
    data: PartnerPortalData | null;
    notFound: boolean;
    error: string | null;
  }> => {
    if (!token) {
      return { data: null, notFound: true, error: "Please check your collaborator portal URL." };
    }
    try {
      const res = await resilientFetch(`/api/partners/portal/${encodeURIComponent(token)}`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
        timeoutMs: 8000,
      });
      const json = (await res.clone().json().catch(() => null)) as {
        data?: PartnerPortalData;
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        const isConfirmedNotFound = res.status === 404 && Boolean(json?.error?.message);
        const msg = isConfirmedNotFound
          ? json?.error?.message || "Partner tracking portal not found"
          : await readApiError(res, "Could not load partner portal. Please tap Retry.");
        return { data: null, notFound: isConfirmedNotFound, error: msg };
      }
      if (!json?.data) {
        return {
          data: null,
          notFound: false,
          error: "Connection returned an unexpected response. Please tap Retry.",
        };
      }
      return { data: json.data, notFound: false, error: null };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load partner portal. Please tap Retry.";
      return { data: null, notFound: false, error: msg };
    }
  }, [token]);

  const loadPortal = useCallback(async () => {
    if (data) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    setNotFoundError(false);

    const result = await fetchPortalData();
    if (result.data) {
      setData(result.data);
    } else {
      setNotFoundError(result.notFound);
      setError(result.error);
    }
    setLoading(false);
    setRefreshing(false);
  }, [data, fetchPortalData]);

  useEffect(() => {
    if (initialData || initialNotFound) return;
    let active = true;
    void fetchPortalData().then((result) => {
      if (!active) return;
      if (result.data) {
        setData(result.data);
        setError(null);
        setNotFoundError(false);
      } else {
        setNotFoundError(result.notFound);
        setError(result.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [initialData, initialNotFound, fetchPortalData]);

  const isKineticPromo = Boolean(
    data &&
      !(data.excludedEventSlugs || []).some((slug) => slug.toLowerCase().includes("kinetic")),
  );
  const defaultPromoSlug = isKineticPromo
    ? "kinetic-run-virtual-challenge-2026"
    : "farmers-day-virtual-challenge-2026";
  const promoEventTitle = isKineticPromo
    ? "Kinetic Run Virtual Challenge 2026"
    : "Farmers Day Virtual Challenge 2026";
  const promoLink = data
    ? `https://www.runnerup.in/events/${defaultPromoSlug}?ref=${data.code}`
    : "";

  const filteredRows = useMemo(() => {
    if (!data) return [];
    return data.rows.filter((r) => {
      if (eventFilter !== "all" && r.eventId !== eventFilter) return false;
      if (statusFilter !== "all" && r.paymentStatus !== statusFilter) return false;
      return true;
    });
  }, [data, eventFilter, statusFilter]);

  async function copyLink() {
    if (!promoLink) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(promoLink);
      } else {
        const ta = document.createElement("textarea");
        ta.value = promoLink;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = promoLink;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        // ignore
      }
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090d12] flex items-center justify-center text-slate-300">
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <RefreshCw className="h-4 w-4 animate-spin text-orange-400" />
          Loading live collaborator portal...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#090d12] flex items-center justify-center px-4 text-center">
        <div className="max-w-md rounded-2xl border border-slate-800 bg-[#111827] p-8 space-y-4">
          {notFoundError ? (
            <Lock className="mx-auto h-8 w-8 text-orange-400" />
          ) : (
            <RefreshCw className="mx-auto h-8 w-8 text-orange-400" />
          )}
          <h1 className="text-lg font-bold text-white">
            {notFoundError ? "Portal Link Not Found" : "Could Not Load Partner Portal"}
          </h1>
          <p className="text-xs text-slate-400">
            {error || "Please check your collaborator portal URL."}
          </p>
          {!notFoundError && (
            <button
              type="button"
              onClick={() => void loadPortal()}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-500 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Try Again
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090d12] text-slate-100">
      {/* Header */}
      <div className="border-b border-slate-800/80 bg-[#0d131c]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-tight text-white">
                RUNNER<span className="text-orange-500">UP</span>
              </span>
              <span className="rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <BadgeCheck className="mr-1 inline h-3 w-3" /> Official Partner Portal
              </span>
            </div>
            <h1 className="mt-1 text-xl font-bold text-white">
              {data.name} <span className="text-sm font-semibold text-orange-400">({data.instagramHandle})</span>
            </h1>
          </div>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadPortal()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-slate-500 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing..." : "Refresh Live Stats"}
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* Promo Link & One-Time Settlement Policy */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#111827] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Your Promotional Tracking Link · {data.commissionRatePct}% Commission
              </div>
              <span className="rounded-lg bg-slate-800 px-2.5 py-1 font-mono text-xs font-bold text-orange-300">
                Code: {data.code}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 truncate rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-sky-300">
                {promoLink}
              </div>
              <button
                type="button"
                onClick={() => void copyLink()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-orange-500 cursor-pointer shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied!" : "Copy Link"}
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Share this link in your Instagram bio, Stories, Reels, or WhatsApp for{" "}
              <strong className="text-slate-200">{promoEventTitle}</strong> and upcoming events. Anyone who registers and completes payment through your link is automatically credited to you.
            </p>
          </div>

          <div className="rounded-2xl border border-orange-500/30 bg-orange-950/20 p-5 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-400">
                <Wallet className="h-4 w-4" /> Settlement Schedule
              </div>
              <div className="mt-1.5 text-sm font-bold text-white">One-Time Post-Event Settlement</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Your {data.commissionRatePct}% commission accrues live on every verified paid registration and is settled in <strong>one single payout after the event concludes</strong>.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-[11px] text-slate-300">
              Pending Post-Event Payout:{" "}
              <strong className="text-orange-400">{formatInr(data.metrics.payableCommissionPaise)}</strong>
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div className="text-[11px] font-semibold text-slate-400">Link Clicks</div>
            <div className="mt-1 text-2xl font-black text-white">{data.clickCount}</div>
            <div className="mt-1 text-[11px] text-sky-400">
              Checkout opened: {data.metrics.checkoutOpenCount ?? data.checkoutOpenCount ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div className="text-[11px] font-semibold text-slate-400">Paid Registrations</div>
            <div className="mt-1 text-2xl font-black text-emerald-400">{data.metrics.paidCount}</div>
            <div className="mt-1 text-[11px] text-slate-400">{data.metrics.conversionRatePct}% conversion</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div className="text-[11px] font-semibold text-slate-400">Checkouts Started</div>
            <div className="mt-1 text-2xl font-black text-amber-400">{data.metrics.totalStarted}</div>
            <div className="mt-1 text-[11px] text-slate-400">{data.metrics.unpaidCount} unpaid pending</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div className="text-[11px] font-semibold text-slate-400">Gross Paid Sales</div>
            <div className="mt-1 text-2xl font-black text-white">{formatInr(data.metrics.grossPaidPaise)}</div>
            <div className="mt-1 text-[11px] text-slate-400">Verified paid orders</div>
          </div>
          <div className="rounded-2xl border border-orange-500/40 bg-orange-950/20 p-4">
            <div className="text-[11px] font-semibold text-orange-300">Payable ({data.commissionRatePct}%)</div>
            <div className="mt-1 text-2xl font-black text-orange-400">
              {formatInr(data.metrics.payableCommissionPaise)}
            </div>
            <div className="mt-1 text-[11px] text-orange-300/80">1-time post-event</div>
          </div>
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4">
            <div className="text-[11px] font-semibold text-emerald-300">Settled Total</div>
            <div className="mt-1 text-2xl font-black text-emerald-400">
              {formatInr(data.metrics.settledCommissionPaise)}
            </div>
            <div className="mt-1 text-[11px] text-emerald-300/80">
              All-time: {formatInr(data.metrics.totalCommissionPaise)}
            </div>
          </div>
        </div>

        {/* Event-wise One-Time Settlement Status */}
        {data.eventBreakdown.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">Event-Wise One-Time Settlement Status</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {data.eventBreakdown.map((ev) => (
                <div key={ev.eventId} className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">{ev.eventTitle}</div>
                      <div className="text-[11px] text-slate-400">Concludes: {formatIst(ev.endsAt)}</div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        ev.settlementState === "SETTLED"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : ev.settlementState === "READY_FOR_ONE_TIME_SETTLEMENT"
                            ? "bg-sky-500/20 text-sky-300"
                            : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {ev.settlementState === "SETTLED"
                        ? "Settled"
                        : ev.settlementState === "READY_FOR_ONE_TIME_SETTLEMENT"
                          ? "Ready for Settlement"
                          : "Accruing (Until Event Ends)"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <span className="text-slate-400">
                      Paid: <strong className="text-white">{ev.paidCount}</strong> · Gross:{" "}
                      <strong className="text-white">{formatInr(ev.grossPaidPaise)}</strong>
                    </span>
                    <span className="font-bold text-orange-400">
                      {ev.settlementState === "SETTLED"
                        ? `Settled: ${formatInr(ev.settledCommissionPaise)}`
                        : `Payable: ${formatInr(ev.payableCommissionPaise)}`}
                    </span>
                  </div>
                  {ev.settlementRef && (
                    <div className="text-[11px] text-emerald-400">
                      Ref: <span className="font-mono">{ev.settlementRef}</span> · {formatIst(ev.settledAt)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Privacy-Safe Attribution Ledger */}
        <div className="rounded-2xl border border-slate-800 bg-[#111827] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-white">Live Referred Registrations (Privacy-Protected)</h2>
              <p className="text-xs text-slate-400">
                Customer emails and phone numbers are masked for privacy; all Bib numbers and paid amounts update in real time.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
              >
                <option value="all">All Events</option>
                {data.eventBreakdown.map((ev) => (
                  <option key={ev.eventId} value={ev.eventId}>
                    {ev.eventTitle}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "all" | "PAID" | "PENDING_PAYMENT")}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="PAID">Paid Only</option>
                <option value="PENDING_PAYMENT">Unpaid Only</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Bib #</th>
                  <th className="px-4 py-3">Runner</th>
                  <th className="px-4 py-3">Event &amp; Category</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">{data.commissionRatePct}% Commission</th>
                  <th className="px-4 py-3">Settlement</th>
                  <th className="px-4 py-3">Date (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                      No referred registrations recorded yet. Share your tracking link above to see live entries appear here.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-900/40">
                      <td className="px-4 py-3 font-mono font-bold text-white">#{r.bibNumber}</td>
                      <td className="px-4 py-3 font-semibold text-white">{r.participantLabel}</td>
                      <td className="px-4 py-3">
                        <div className="text-slate-200">{r.eventTitle}</div>
                        <div className="text-[11px] text-slate-400">
                          {r.distance} · {r.activityType}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">
                        {r.paymentStatus === "PAID" ? formatInr(r.amountPaidPaise) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {r.paymentStatus === "PAID" ? (
                          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            PAID
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                            UNPAID
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold text-orange-400">
                        {r.paymentStatus === "PAID" ? formatInr(r.commissionPaise) : "₹0"}
                      </td>
                      <td className="px-4 py-3">
                        {r.attributionStatus === "SETTLED" ? (
                          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            SETTLED
                          </span>
                        ) : r.paymentStatus === "PAID" ? (
                          <span className="rounded-full bg-orange-500/15 px-2.5 py-0.5 text-[10px] font-bold text-orange-300">
                            POST-EVENT PAYOUT
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{formatIst(r.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
