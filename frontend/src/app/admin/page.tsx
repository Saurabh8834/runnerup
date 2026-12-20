"use client";

import { useAuth } from "@clerk/nextjs";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Filter,
  IndianRupee,
  Medal,
  PackageCheck,
  RefreshCw,
  Sparkles,
  Trophy,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminFetch, formatDateTime, formatInrFromPaise, getFastAdminToken } from "../../lib/admin-api";
import { AdminEmpty, AdminPageHeader, AdminPanel, AdminStat, CustomerStatusDot } from "./ui";
import { AdminEventScopeBar } from "./admin-event-scope";
import { useAdminEventScope } from "./admin-event-context";
import { TRAFFIC_CHANNEL_META, TRAFFIC_CHANNEL_ORDER, TrafficSourceBadge, TrafficSourceFields } from "./traffic-badge";
import { ActivityTypeBadge } from "./activity-badge";

type EventBreakdown = {
  eventId: string;
  slug: string;
  title: string;
  status: string;
  priceInPaise: number;
  totalRegistrations: number;
  paidCount: number;
  pendingCount: number;
  revenueInPaise: number;
  revenueInr: number;
  conversionRate: number;
  sharePercent: number;
  medalsDelivered?: number;
  medalsDispatched?: number;
  medalsPending?: number;
  totalMedals?: number;
  deliveryRate?: number;
  deliveredPercent?: number;
};

type DailyTrend = {
  date: string;
  label: string;
  revenuePaise: number;
  revenueInr: number;
  regsCount: number;
  paidCount: number;
};

type Overview = {
  timeRange: "today" | "3d" | "7d" | "30d" | "all";
  eventId: string | null;
  stats: {
    revenueInPaise: number;
    revenueInr: number;
    registrations: number;
    confirmedRegs: number;
    pendingPayment: number;
    paidCount: number;
    avgOrderValueInr: number;
    conversionRate: number;
    events: number;
    openEvents: number;
    pendingProofs: number;
    certificates: number;
    medalsDispatched?: number;
    medalsDelivered?: number;
    medalsTotalDispatched?: number;
    medalsPending: number;
    users: number;
  };
  eventBreakdown: EventBreakdown[];
  dailyTrend: DailyTrend[];
  allEvents: Array<{
    id: string;
    slug: string;
    title: string;
    status: string;
    startsAt?: string;
    endsAt?: string;
    proofClosesAt?: string;
  }>;
  recentRegistrations: Array<
    TrafficSourceFields & {
      id: string;
      bibNumber: string;
      distance: string;
      activityType?: string | null;
      status: string;
      registeredAt: string;
      user: { name: string; email: string };
      event: { title: string; slug: string };
      payment?: { status: string; amountInPaise: number } | null;
    }
  >;
  recentPayments: Array<{
    id: string;
    status: string;
    amountInPaise: number;
    createdAt: string;
    registration: TrafficSourceFields & {
      bibNumber: string;
      user: { name: string };
      event: { title: string };
    };
  }>;
  trafficBreakdown?: Record<string, { total: number; paid: number }>;
};

type CollaboratorRow = {
  id: string;
  bibNumber: string;
  fullName?: string;
  email?: string;
  participantLabel?: string;
  runnerName?: string;
  runnerEmail?: string;
  eventTitle: string;
  eventSlug: string;
  distance: string;
  paymentStatus: string;
  amountPaidPaise: number;
  commissionPaise: number;
  attributionStatus: string;
  createdAt: string;
};

type CollaboratorSummary = {
  id: string;
  name: string;
  instagramHandle: string;
  code: string;
  portalToken: string;
  email: string | null;
  phone: string | null;
  commissionRatePct: number;
  excludedEventSlugs: string[];
  promoLink: string;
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
  rows: CollaboratorRow[];
};

const TIME_RANGES = [
  { key: "today", label: "Today" },
  { key: "3d", label: "Past 3 Days" },
  { key: "7d", label: "Past 7 Days" },
  { key: "30d", label: "This Month (30d)" },
  { key: "all", label: "All Time" },
] as const;

const overviewCacheMap = new Map<string, Overview>();

export default function AdminOverviewPage() {
  const { getToken, isSignedIn } = useAuth();

  // Default to all (All Time) so all lifetime revenue, registrations, and metrics show immediately matching Razorpay
  const [selectedRange, setSelectedRange] = useState<"today" | "3d" | "7d" | "30d" | "all">("all");
  const {
    events: scopedEvents,
    selectedEventId,
    setSelectedEventId,
    isFarmers,
    isKinetic,
    isCancer,
    isAirForce,
    isCombined,
  } = useAdminEventScope();

  const scopeKey = `${selectedRange}:${selectedEventId || "all"}`;
  const [data, setData] = useState<Overview | null>(() => overviewCacheMap.get(scopeKey) ?? null);
  const [loading, setLoading] = useState(() => !overviewCacheMap.has(scopeKey));
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef(0);

  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [collaborators, setCollaborators] = useState<CollaboratorSummary[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyCollaboratorText = useCallback(async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore clipboard failures
    }
  }, []);

  const load = useCallback(async () => {
    const currentKey = `${selectedRange}:${selectedEventId || "all"}`;
    const cached = overviewCacheMap.get(currentKey) ?? null;
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const thisReqId = ++reqIdRef.current;
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      const queryParams = new URLSearchParams();
      queryParams.set("range", selectedRange);
      if (selectedEventId && selectedEventId !== "all") {
        queryParams.set("eventId", selectedEventId);
      }

      const [overviewRes, partnersRes] = await Promise.allSettled([
        adminFetch<{ data: Overview }>(`/api/admin/overview?${queryParams.toString()}`, token),
        adminFetch<{ data: CollaboratorSummary[] }>("/api/admin/partners", token),
      ]);

      if (overviewRes.status === "rejected") {
        throw overviewRes.reason;
      }

      const json = overviewRes.value;
      overviewCacheMap.set(currentKey, json.data);
      if (thisReqId === reqIdRef.current) {
        setData(json.data);
        if (partnersRes.status === "fulfilled") {
          setCollaborators(partnersRes.value.data || []);
        }
        setError(null);
      }
    } catch (err) {
      if (thisReqId === reqIdRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load admin metrics");
      }
    } finally {
      if (thisReqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, [getToken, isSignedIn, selectedEventId, selectedRange]);

  async function handleSyncRazorpay() {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      const json = await adminFetch<{
        data: { synced: number; totalPaid: number; totalRevenue: number; message: string };
      }>("/api/admin/payments/sync", token, { method: "POST", timeoutMs: 60000 });
      overviewCacheMap.clear();
      setSyncMessage(json.data.message);
      await load();
      setTimeout(() => setSyncMessage(null), 6000);
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : "Sync failed");
      setTimeout(() => setSyncMessage(null), 6000);
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  if (error && !data) {
    return (
      <div>
        <AdminPageHeader title="Executive Overview" description="Could not load live metrics." />
        <div className="admin-panel admin-panel-pad">
          <p className="admin-danger" style={{ margin: 0 }}>
            {error}
          </p>
          <button className="btn btn-secondary" onClick={() => void load()} style={{ marginTop: "0.85rem" }} type="button">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const maxDailyRev = data ? Math.max(...data.dailyTrend.map((d) => d.revenueInr), 100) : 100;

  return (
    <div className="admin-stack pb-12">
      {/* ── TOP HEADER WITH CONTROLS ──────────────────────────── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-(--line) pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500 font-bold text-xs">
              <Sparkles className="h-4 w-4" />
            </span>
            <p className="admin-kicker mb-0">Executive Analytics</p>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-1 text-(--foreground)">
            Revenue & Performance
          </h1>
          <p className="text-xs sm:text-sm text-(--muted) mt-0.5">
            Real-time breakdown of event revenue, conversions, and fulfillment pipeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void handleSyncRazorpay()}
            disabled={syncing}
            className="btn btn-secondary h-9 px-3 text-xs flex items-center gap-1.5 cursor-pointer text-amber-500 hover:text-amber-400 border-amber-500/30"
            title="Reconcile captured payments from Razorpay and sync user accounts"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "Syncing..." : "Sync Users & Payments"}</span>
          </button>
          <button
            onClick={() => void load()}
            disabled={loading}
            className="btn btn-secondary h-9 px-3 text-xs flex items-center gap-1.5 cursor-pointer"
            type="button"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <Link className="btn btn-secondary h-9 px-3 text-xs" href="/admin/proofs">
            Review Proofs ({data?.stats.pendingProofs ?? 0})
          </Link>
          <Link className="btn btn-primary h-9 px-3 text-xs" href="/admin/events">
            + New Event
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-400 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button className="underline font-bold cursor-pointer" onClick={() => void load()} type="button">
            Retry
          </button>
        </div>
      )}

      {syncMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{syncMessage}</span>
        </div>
      )}

      {/* ── EVENT SCOPE SWITCHER & DATES BANNER ─────────────── */}
      <AdminEventScopeBar
        events={data?.allEvents ?? []}
        selectedEventId={selectedEventId}
        onSelectEvent={(id) => setSelectedEventId(id)}
        sectionName="Overview"
        revenuePaise={data?.stats.revenueInPaise}
        paidCount={data?.stats.paidCount}
        totalCount={data?.stats.registrations}
      />

      {/* ── OFFICIAL CHALLENGE RADAR (SEPARATED BY EVENT) ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4">
        {/* Card 1: Farmers Day Virtual Challenge 2026 */}
        {(() => {
          const evStats = data?.eventBreakdown.find((e) => e.slug.includes("farmer"));
          return (
            <div className={`rounded-2xl border-2 p-5 relative overflow-hidden shadow-sm transition-all flex flex-col justify-between h-full min-w-0 ${
              isFarmers
                ? "border-emerald-500 bg-gradient-to-br from-emerald-500/15 via-emerald-500/5 to-transparent ring-2 ring-emerald-500/30"
                : "border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent"
            }`}>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 whitespace-nowrap">
                    🌾 Live &amp; Open
                  </span>
                  <span className="text-xs font-mono text-(--muted) whitespace-nowrap">23–30 Dec 2026</span>
                </div>

                <h3 className="text-base font-black text-(--foreground) mt-3 flex items-start gap-2 leading-snug">
                  <span className="shrink-0">🌾</span>
                  <span>Farmers Day Virtual Challenge 2026</span>
                </h3>
                <p className="text-xs text-(--muted) mt-1">Kisan Diwas · Medal + Keychain + Magnet · ₹499</p>
              </div>

              <div>
                <div className="mt-4 pt-3.5 border-t border-(--line) space-y-3">
                  <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-(--line)/70">
                    <span className="text-[10px] text-(--muted) uppercase font-bold tracking-wider">Revenue</span>
                    <span className="text-lg font-black text-emerald-400 font-mono tabular-nums">
                      {formatInrFromPaise(evStats?.revenueInPaise ?? 0)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold tracking-wider truncate">Paid Runners</div>
                      <div className="text-base font-black text-(--foreground) font-mono tabular-nums mt-0.5">
                        {evStats?.paidCount ?? 0}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold tracking-wider truncate">Pending</div>
                      <div className="text-base font-black text-amber-400 font-mono tabular-nums mt-0.5">
                        {evStats?.pendingCount ?? 0}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ev = data?.allEvents.find((e) => e.slug.includes("farmer")) || scopedEvents.find((e) => e.slug.includes("farmer"));
                      if (ev) setSelectedEventId(ev.id);
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl font-black text-xs uppercase tracking-wider cursor-pointer shadow-sm transition-all ${
                      isFarmers
                        ? "bg-emerald-400 text-slate-950 font-black"
                        : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                    }`}
                  >
                    {isFarmers ? "✓ Focused" : "Focus Scope →"}
                  </button>
                  <Link
                    href="/admin/farmers-day"
                    className="px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-black text-xs uppercase tracking-wider transition-all inline-flex items-center"
                  >
                    Hub
                  </Link>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Card 2: Kinetic Run Virtual Challenge 2026 */}
        {(() => {
          const evStats = data?.eventBreakdown.find((e) => e.slug.includes("kinetic"));
          return (
            <div className={`rounded-2xl border-2 p-5 relative overflow-hidden shadow-sm transition-all flex flex-col justify-between h-full min-w-0 ${
              isKinetic
                ? "border-amber-500 bg-gradient-to-br from-amber-500/15 via-amber-500/5 to-transparent ring-2 ring-amber-500/30"
                : "border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent"
            }`}>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30 whitespace-nowrap">
                    ⚡ Live &amp; Open
                  </span>
                  <span className="text-xs font-mono text-(--muted) whitespace-nowrap">10–20 Dec 2026</span>
                </div>

                <h3 className="text-base font-black text-(--foreground) mt-3 flex items-start gap-2 leading-snug">
                  <span className="shrink-0">⚡</span>
                  <span>Kinetic Run Virtual Challenge 2026</span>
                </h3>
                <p className="text-xs text-(--muted) mt-1">Momentum &amp; Endurance · Official ₹499</p>
              </div>

              <div>
                <div className="mt-4 pt-3.5 border-t border-(--line) space-y-3">
                  <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-(--line)/70">
                    <span className="text-[10px] text-(--muted) uppercase font-bold tracking-wider">Revenue</span>
                    <span className="text-lg font-black text-amber-400 font-mono tabular-nums">
                      {formatInrFromPaise(evStats?.revenueInPaise ?? 0)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold tracking-wider truncate">Paid Runners</div>
                      <div className="text-base font-black text-(--foreground) font-mono tabular-nums mt-0.5">
                        {evStats?.paidCount ?? 0}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold tracking-wider truncate">Medals Pipeline</div>
                      <div className="text-xs font-black text-amber-400 font-mono mt-1.5">
                        In Production
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const ev = data?.allEvents.find((e) => e.slug.includes("kinetic")) || scopedEvents.find((e) => e.slug.includes("kinetic"));
                    if (ev) setSelectedEventId(ev.id);
                  }}
                  className={`w-full mt-4 py-2 px-3 rounded-xl font-black text-xs uppercase tracking-wider cursor-pointer shadow-sm transition-all ${
                    isKinetic
                      ? "bg-amber-400 text-slate-950 font-black"
                      : "bg-amber-500 hover:bg-amber-400 text-slate-950"
                  }`}
                >
                  {isKinetic
                    ? "✓ Currently Focused"
                    : "Focus Kinetic Data →"}
                </button>
              </div>
            </div>
          );
        })()}

        {/* Card 3: National Cancer Awareness Day 2026 */}
        {(() => {
          const evStats = data?.eventBreakdown.find((e) => e.slug.includes("cancer"));
          return (
            <div className={`rounded-2xl border-2 p-5 relative overflow-hidden shadow-sm transition-all flex flex-col justify-between h-full min-w-0 ${
              isCancer
                ? "border-purple-500 bg-gradient-to-br from-purple-500/15 via-purple-500/5 to-transparent ring-2 ring-purple-500/30"
                : "border-(--line-strong) bg-gradient-to-br from-purple-500/5 via-transparent to-transparent"
            }`}>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-zinc-800 text-zinc-300 border border-zinc-700 whitespace-nowrap">
                    ⚪ Closed
                  </span>
                  <span className="text-xs font-mono text-(--muted) whitespace-nowrap">7–17 Nov 2026</span>
                </div>

                <h3 className="text-base font-black text-(--foreground) mt-3 flex items-start gap-2 leading-snug">
                  <span className="shrink-0">🎗️</span>
                  <span>National Cancer Awareness Day 2026</span>
                </h3>
                <p className="text-xs text-(--muted) mt-1">Concluded · Commemorative 3D Metal Medal</p>
              </div>

              <div>
                <div className="mt-4 pt-3.5 border-t border-(--line) space-y-3">
                  <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-(--line)/70">
                    <span className="text-[10px] text-(--muted) uppercase font-bold tracking-wider">Revenue</span>
                    <span className="text-lg font-black text-purple-400 font-mono tabular-nums">
                      {formatInrFromPaise(evStats?.revenueInPaise ?? 0)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold tracking-wider truncate">Paid Runners</div>
                      <div className="text-base font-black text-(--foreground) font-mono tabular-nums mt-0.5">
                        {evStats?.paidCount ?? 0}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold tracking-wider truncate">Medals Delivered</div>
                      <div className="text-base font-black text-emerald-400 font-mono tabular-nums mt-0.5">
                        {evStats?.medalsDelivered ?? 0}
                        <span className="text-xs text-(--muted) font-normal ml-0.5">
                          /{evStats?.paidCount ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const ev = data?.allEvents.find((e) => e.slug.includes("cancer")) || scopedEvents.find((e) => e.slug.includes("cancer"));
                    if (ev) setSelectedEventId(ev.id);
                  }}
                  className={`w-full mt-4 py-2 px-3 rounded-xl font-black text-xs uppercase tracking-wider cursor-pointer shadow-sm transition-all ${
                    isCancer
                      ? "bg-purple-400 text-slate-950 font-black"
                      : "bg-slate-700 hover:bg-slate-600 text-white"
                  }`}
                >
                  {isCancer
                    ? "✓ Currently Focused"
                    : "Focus Cancer Data →"}
                </button>
              </div>
            </div>
          );
        })()}

        {/* Card 4: Indian Air Force Day 2026 */}
        {(() => {
          const evStats = data?.eventBreakdown.find((e) => e.slug.includes("air-force"));
          return (
            <div className={`rounded-2xl border p-5 relative overflow-hidden shadow-sm transition-all flex flex-col justify-between h-full min-w-0 ${
              isAirForce
                ? "border-sky-500 bg-gradient-to-br from-sky-500/15 via-sky-500/5 to-transparent ring-2 ring-sky-500/30"
                : "border-(--line-strong) bg-gradient-to-br from-sky-500/5 via-transparent to-transparent"
            }`}>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-zinc-800 text-zinc-300 border border-zinc-700 whitespace-nowrap">
                    ⚪ Closed
                  </span>
                  <span className="text-xs font-mono text-(--muted) whitespace-nowrap">25–30 Oct 2026</span>
                </div>

                <h3 className="text-base font-black text-(--foreground) mt-3 flex items-start gap-2 leading-snug">
                  <span className="shrink-0">🇮🇳</span>
                  <span>Indian Air Force Day Virtual Challenge 2026</span>
                </h3>
                <p className="text-xs text-(--muted) mt-1">Commemorative Virtual Marathon</p>
              </div>

              <div>
                <div className="mt-4 pt-3.5 border-t border-(--line) space-y-3">
                  <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-(--line)/70">
                    <span className="text-[10px] text-(--muted) uppercase font-bold tracking-wider">Final Revenue</span>
                    <span className="text-lg font-black text-(--foreground) font-mono tabular-nums">
                      {formatInrFromPaise(evStats?.revenueInPaise ?? 0)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold tracking-wider truncate">Total Paid</div>
                      <div className="text-base font-black text-(--foreground) font-mono tabular-nums mt-0.5">
                        {evStats?.paidCount ?? 0}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold tracking-wider truncate">Medals Delivered</div>
                      <div className="text-base font-black text-emerald-400 font-mono tabular-nums mt-0.5">
                        {evStats?.medalsDelivered ?? 0}
                        <span className="text-xs text-(--muted) font-normal ml-0.5">
                          /{evStats?.paidCount ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const ev = data?.allEvents.find((e) => e.slug.includes("air-force")) || scopedEvents.find((e) => e.slug.includes("air-force"));
                    if (ev) setSelectedEventId(ev.id);
                  }}
                  className={`w-full mt-4 py-2 px-3 rounded-xl border border-(--line) font-black text-xs uppercase tracking-wider cursor-pointer transition-all ${
                    isAirForce
                      ? "bg-sky-400 text-slate-950 font-black"
                      : "bg-(--panel-soft) hover:bg-(--panel) text-(--foreground)"
                  }`}
                >
                  {isAirForce
                    ? "✓ Currently Focused"
                    : "Focus IAF Archive →"}
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ── FILTER TOOLBAR (Time Range Only - No Duplicate Event Dropdown) ── */}
      <div className="rounded-2xl border border-(--line) bg-(--panel) p-3 sm:p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-(--muted) mr-1 flex items-center gap-1 shrink-0">
              <Clock className="h-3 w-3 text-(--sage)" /> Range:
            </span>
            {TIME_RANGES.map((t) => {
              const active = selectedRange === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setSelectedRange(t.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                    active
                      ? "bg-(--sage) text-(--on-accent) shadow-sm"
                      : "border border-(--line) bg-(--panel-soft) text-(--muted) hover:border-(--sage)/30 hover:text-(--foreground)"
                  }`}
                  type="button"
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-(--muted)">
            Showing: <strong className="text-(--foreground)">{isCombined ? "Combined Records" : (data?.allEvents.find((e) => e.id === selectedEventId)?.title ?? "Selected Event")}</strong>
          </div>
        </div>
      </div>

      {/* ── KPI METRICS CARDS (5 Core Business Metrics) ───────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Revenue
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600">
              <IndianRupee className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black tabular-nums text-(--foreground)">
              {formatInrFromPaise(data?.stats.revenueInPaise ?? 0)}
            </div>
            <p className="text-[0.65rem] text-(--muted) mt-0.5">
              Avg ₹{data?.stats.avgOrderValueInr ?? 0} / order
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-(--line) bg-(--panel) p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-(--muted)">
              Registrations
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-(--panel-soft) text-(--sage)">
              <Users className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black tabular-nums text-(--foreground)">
              {data?.stats.registrations ?? 0}
            </div>
            <p className="text-[0.65rem] text-(--muted) mt-0.5">
              {data?.stats.confirmedRegs ?? 0} paid · {data?.stats.pendingPayment ?? 0} pending
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-(--line) bg-(--panel) p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-(--muted)">
              Conversion
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-(--panel-soft) text-emerald-500">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400">
              {data?.stats.conversionRate ?? 0}%
            </div>
            <p className="text-[0.65rem] text-(--muted) mt-0.5">Paid vs Total</p>
          </div>
        </div>

        <div className="rounded-2xl border border-(--line) bg-(--panel) p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-(--muted)">
              Proof Queue
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-(--panel-soft) text-amber-500">
              <Clock className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black tabular-nums text-(--foreground)">
              {data?.stats.pendingProofs ?? 0}
            </div>
            <p className="text-[0.65rem] text-(--muted) mt-0.5">
              <Link href="/admin/proofs" className="text-(--sage) hover:underline">
                Review queue →
              </Link>
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-(--line) bg-(--panel) p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-(--muted)">
              Medals Fulfillment
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-(--panel-soft) text-(--sage)">
              <Medal className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400">
              {(data?.stats.medalsDelivered ?? 0) + (data?.stats.medalsDispatched ?? 0)}
            </div>
            <p className="text-[0.65rem] text-(--muted) mt-0.5">
              <span className="text-emerald-400 font-semibold">{data?.stats.medalsDelivered ?? 0} delivered</span>
              {" · "}
              <Link href="/admin/medals" className="text-(--sage) hover:underline">
                {data?.stats.medalsDispatched ?? 0} in-transit →
              </Link>
            </p>
          </div>
        </div>

      </div>

      {/* ── LIVE EVENT MEDAL DELIVERY PIPELINE (SEPARATED BY EVENT) ── */}
      <div className="rounded-2xl border border-(--line) bg-(--panel) p-4 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 font-bold text-xs">
                <Truck className="h-3.5 w-3.5" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-(--foreground)">
                Live Event Medal Delivery Pipeline
              </h2>
            </div>
            <p className="text-xs text-(--muted) mt-0.5">
              Real-time consignment fulfillment, live Delhivery &amp; DTDC tracking scans, and dispatch pipelines separated by challenge.
            </p>
          </div>
          <Link
            href="/admin/medals"
            className="btn btn-secondary h-8 px-3 text-xs flex items-center gap-1.5 w-fit font-bold"
          >
            <PackageCheck className="h-3.5 w-3.5 text-(--sage)" />
            <span>Open Delivery Hub</span>
            <ArrowUpRight className="h-3 w-3 ml-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4">
          {/* 0. Farmers Day Virtual Challenge 2026 */}
          {(() => {
            const ev = data?.eventBreakdown.find((e) => e.slug.includes("farmer"));
            const total = ev?.paidCount ?? 0;
            const delivered = ev?.medalsDelivered ?? 0;
            const dispatched = ev?.medalsDispatched ?? 0;
            const pending = ev?.medalsPending ?? total;

            return (
              <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent p-4 flex flex-col justify-between min-w-0">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base shrink-0">🌾</span>
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm text-(--foreground) leading-tight truncate">Farmers Day 2026</h3>
                        <p className="text-[0.65rem] text-emerald-400 font-mono">23–30 Dec · Active Challenge</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 whitespace-nowrap shrink-0">
                      OPEN · LIVE
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-(--muted) text-[11px] font-semibold">Fulfillment Pipeline</span>
                      <span className="font-mono text-[11px] font-bold text-emerald-400">Accepting Entries</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-black/40 overflow-hidden border border-white/5">
                      <div className="h-full bg-emerald-500/40 rounded-full w-full animate-pulse" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-(--line) text-center">
                    <div className="rounded-lg bg-black/20 p-2 min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold truncate">Claimed</div>
                      <div className="text-base font-black text-(--foreground) font-mono tabular-nums mt-0.5">{total}</div>
                    </div>
                    <div className="rounded-lg bg-black/20 p-2 min-w-0">
                      <div className="text-[10px] text-amber-400 uppercase font-bold truncate">Dispatched</div>
                      <div className="text-base font-black text-amber-400 font-mono tabular-nums mt-0.5">{dispatched}</div>
                    </div>
                    <div className="rounded-lg bg-black/20 p-2 min-w-0">
                      <div className="text-[10px] text-emerald-400 uppercase font-bold truncate">Delivered</div>
                      <div className="text-base font-black text-emerald-400 font-mono tabular-nums mt-0.5">{delivered}</div>
                    </div>
                  </div>

                  <div className="mt-3 text-[11px] text-(--muted) flex items-center justify-between">
                    <span>Kit Includes:</span>
                    <span className="font-semibold text-(--foreground)">Medal + Keychain + Magnet</span>
                  </div>
                </div>

                <Link
                  href={ev?.eventId ? `/admin/medals?eventId=${ev.eventId}` : "/admin/farmers-day"}
                  className="mt-4 block w-full text-center py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold text-xs transition-colors"
                >
                  Open Farmers Queue ({pending} Pending) →
                </Link>
              </div>
            );
          })()}

          {/* 1. Kinetic Run Virtual Challenge */}
          {(() => {
            const ev = data?.eventBreakdown.find((e) => e.slug.includes("kinetic"));
            const total = ev?.paidCount ?? 0;
            const delivered = ev?.medalsDelivered ?? 0;
            const dispatched = ev?.medalsDispatched ?? 0;
            const pending = ev?.medalsPending ?? total;

            return (
              <div className="rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent p-4 flex flex-col justify-between min-w-0">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base shrink-0">⚡</span>
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm text-(--foreground) leading-tight truncate">Kinetic Run 2026</h3>
                        <p className="text-[0.65rem] text-amber-400 font-mono">10–20 Dec · Active Challenge</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30 whitespace-nowrap shrink-0">
                      OPEN · UPCOMING
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-(--muted) text-[11px] font-semibold">Fulfillment Pipeline</span>
                      <span className="font-mono text-[11px] font-bold text-amber-400">In Production</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-black/40 overflow-hidden border border-white/5">
                      <div className="h-full bg-amber-500/40 rounded-full w-full animate-pulse" />
                    </div>
                  </div>

                  {/* Quantitative Stats */}
                  <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-(--line) text-center">
                    <div className="rounded-lg bg-black/20 p-2 min-w-0">
                      <div className="text-[10px] text-(--muted) uppercase font-bold truncate">Claimed</div>
                      <div className="text-base font-black text-(--foreground) font-mono tabular-nums mt-0.5">{total}</div>
                    </div>
                    <div className="rounded-lg bg-black/20 p-2 min-w-0">
                      <div className="text-[10px] text-amber-400 uppercase font-bold truncate">Dispatched</div>
                      <div className="text-base font-black text-amber-400 font-mono tabular-nums mt-0.5">{dispatched}</div>
                    </div>
                    <div className="rounded-lg bg-black/20 p-2 min-w-0">
                      <div className="text-[10px] text-emerald-400 uppercase font-bold truncate">Delivered</div>
                      <div className="text-base font-black text-emerald-400 font-mono tabular-nums mt-0.5">{delivered}</div>
                    </div>
                  </div>

                  <div className="mt-3 text-[11px] text-(--muted) flex items-center justify-between">
                    <span>Logistics Partner:</span>
                    <span className="font-semibold text-(--foreground)">Delhivery Surface &amp; Air</span>
                  </div>
                </div>

                <Link
                  href={ev?.eventId ? `/admin/medals?eventId=${ev.eventId}` : "/admin/medals"}
                  className="mt-4 block w-full text-center py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-bold text-xs transition-colors"
                >
                  View Kinetic Queue ({pending} to Ship) →
                </Link>
              </div>
            );
          })()}

          {/* 2. Cancer Awareness Day 2026 */}
          {(() => {
            const ev = data?.eventBreakdown.find((e) => e.slug.includes("cancer"));
            const total = ev?.paidCount ?? 0;
            const delivered = ev?.medalsDelivered ?? 0;
            const dispatched = ev?.medalsDispatched ?? 0;
            const pending = ev?.medalsPending ?? 0;
            const delPercent = total > 0 ? Math.round((delivered / total) * 100) : 0;
            const dispPercent = total > 0 ? Math.round((dispatched / total) * 100) : 0;

            return (
              <div className="rounded-xl border border-purple-500/30 bg-gradient-to-br from-purple-500/10 via-purple-500/5 to-transparent p-4 flex flex-col justify-between min-w-0">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base shrink-0">🎗️</span>
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm text-(--foreground) leading-tight truncate">Cancer Challenge 2026</h3>
                        <p className="text-[0.65rem] text-purple-400 font-mono">7–17 Nov · Concluded</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-zinc-800 text-zinc-300 border border-zinc-700 whitespace-nowrap shrink-0">
                      CLOSED · FINAL MILE
                    </span>
                  </div>

                  {/* Multi-segment Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-(--muted) text-[11px] font-semibold">Delivery Fulfillment</span>
                      <span className="font-mono text-[11px] font-bold text-emerald-400">{delPercent}% Delivered</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-black/40 overflow-hidden flex border border-white/5">
                      <div style={{ width: `${delPercent}%` }} className="h-full bg-emerald-500 transition-all duration-500" />
                      <div style={{ width: `${dispPercent}%` }} className="h-full bg-sky-400 transition-all duration-500" />
                    </div>
                  </div>

                  {/* Quantitative Stats */}
                  <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-(--line) text-center">
                    <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2 min-w-0">
                      <div className="text-[10px] text-emerald-400 uppercase font-bold truncate">Delivered</div>
                      <div className="text-base font-black text-emerald-400 font-mono tabular-nums mt-0.5">{delivered}</div>
                    </div>
                    <div className="rounded-lg bg-sky-500/10 border border-sky-500/20 p-2 min-w-0">
                      <div className="text-[10px] text-sky-400 uppercase font-bold truncate">In-Transit</div>
                      <div className="text-base font-black text-sky-400 font-mono tabular-nums mt-0.5">{dispatched}</div>
                    </div>
                    <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-2 min-w-0">
                      <div className="text-[10px] text-amber-400 uppercase font-bold truncate">Pending</div>
                      <div className="text-base font-black text-amber-400 font-mono tabular-nums mt-0.5">{pending}</div>
                    </div>
                  </div>

                  <div className="mt-3 text-[11px] text-(--muted) flex items-center justify-between">
                    <span>Active Couriers:</span>
                    <span className="font-semibold text-(--foreground)">Delhivery (344) · DTDC Air (4)</span>
                  </div>
                </div>

                <Link
                  href={ev?.eventId ? `/admin/medals?eventId=${ev.eventId}` : "/admin/medals"}
                  className="mt-4 block w-full text-center py-2 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 font-bold text-xs transition-colors"
                >
                  Manage Cancer Deliveries (Live AWB) →
                </Link>
              </div>
            );
          })()}

          {/* 3. Indian Air Force Day 2026 */}
          {(() => {
            const ev = data?.eventBreakdown.find((e) => e.slug.includes("air-force"));
            const total = ev?.paidCount ?? 0;
            const delivered = ev?.medalsDelivered ?? 0;
            const dispatched = ev?.medalsDispatched ?? 0;
            const pending = ev?.medalsPending ?? 0;
            const delPercent = total > 0 ? Math.round((delivered / total) * 100) : 0;

            return (
              <div className="rounded-xl border border-sky-500/30 bg-gradient-to-br from-sky-500/10 via-sky-500/5 to-transparent p-4 flex flex-col justify-between min-w-0">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base shrink-0">🇮🇳</span>
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm text-(--foreground) leading-tight truncate">Air Force Day 2026</h3>
                        <p className="text-[0.65rem] text-sky-400 font-mono">25–30 Oct · Concluded</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-zinc-800 text-zinc-300 border border-zinc-700 whitespace-nowrap shrink-0">
                      CLOSED · {delPercent}% DELIVERED
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-(--muted) text-[11px] font-semibold">Delivery Fulfillment</span>
                      <span className="font-mono text-[11px] font-bold text-emerald-400">{delPercent}% Delivered</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-black/40 overflow-hidden flex border border-white/5">
                      <div style={{ width: `${delPercent}%` }} className="h-full bg-emerald-500 transition-all duration-500" />
                      <div style={{ width: `${Math.max(0, 100 - delPercent)}%` }} className="h-full bg-sky-400 transition-all duration-500" />
                    </div>
                  </div>

                  {/* Quantitative Stats */}
                  <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-(--line) text-center">
                    <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2 min-w-0">
                      <div className="text-[10px] text-emerald-400 uppercase font-bold truncate">Delivered</div>
                      <div className="text-base font-black text-emerald-400 font-mono tabular-nums mt-0.5">{delivered}</div>
                    </div>
                    <div className="rounded-lg bg-sky-500/10 border border-sky-500/20 p-2 min-w-0">
                      <div className="text-[10px] text-sky-400 uppercase font-bold truncate">In-Transit</div>
                      <div className="text-base font-black text-sky-400 font-mono tabular-nums mt-0.5">{dispatched}</div>
                    </div>
                    <div className="rounded-lg bg-zinc-800/40 border border-zinc-700/50 p-2 min-w-0">
                      <div className="text-[10px] text-zinc-400 uppercase font-bold truncate">Pending</div>
                      <div className="text-base font-black text-zinc-400 font-mono tabular-nums mt-0.5">{pending}</div>
                    </div>
                  </div>

                  <div className="mt-3 text-[11px] text-(--muted) flex items-center justify-between">
                    <span>Active Couriers:</span>
                    <span className="font-semibold text-(--foreground)">Delhivery (307) · DTDC (3) · Post (3)</span>
                  </div>
                </div>

                <Link
                  href={ev?.eventId ? `/admin/medals?eventId=${ev.eventId}` : "/admin/medals"}
                  className="mt-4 block w-full text-center py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-bold text-xs transition-colors"
                >
                  View IAF Medals Archive ({total} Total) →
                </Link>
              </div>
            );
          })()}
        </div>
      </div>

      {/* ── 7-DAY REVENUE TRAJECTORY (Visual Chart) ────────────── */}
      {data?.dailyTrend && data.dailyTrend.length > 0 && (
        <div className="rounded-2xl border border-(--line) bg-(--panel) p-4 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-(--foreground) flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-(--sage)" /> 7-Day Revenue & Daily Order Activity
              </h2>
              <p className="text-xs text-(--muted) mt-0.5">Daily paid collections across active events</p>
            </div>
            <span className="text-xs font-mono font-bold text-amber-500">
              Total {TIME_RANGES.find((t) => t.key === selectedRange)?.label}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-36 pt-6 pb-2 border-b border-(--line)">
            {data.dailyTrend.map((day) => {
              const heightPercent = Math.max(8, Math.min(100, Math.round((day.revenueInr / maxDailyRev) * 100)));
              return (
                <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end group relative">
                  {/* Tooltip on hover */}
                  <div className="opacity-0 pointer-events-none group-hover:opacity-100 absolute -top-10 bg-slate-900 text-white text-[0.65rem] font-bold py-1 px-2 rounded-lg shadow-lg transition-opacity whitespace-nowrap z-20">
                    ₹{day.revenueInr.toLocaleString("en-IN")} · {day.paidCount} orders
                  </div>

                  <div className="text-[0.6rem] sm:text-xs font-mono font-bold text-(--foreground) opacity-75">
                    {day.revenueInr > 0 ? `₹${day.revenueInr >= 1000 ? `${(day.revenueInr / 1000).toFixed(1)}k` : day.revenueInr}` : "—"}
                  </div>

                  <div
                    style={{ height: `${heightPercent}%` }}
                    className={`w-full max-w-10 rounded-t-lg transition-all duration-300 ${
                      day.revenueInr > 0
                        ? "bg-gradient-to-t from-amber-500 to-yellow-400 group-hover:brightness-110 shadow-xs"
                        : "bg-(--panel-soft) border border-dashed border-(--line)"
                    }`}
                  />
                  <span className="text-[0.6rem] sm:text-xs font-semibold text-(--muted) tracking-tight">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── PER-EVENT REVENUE & PERFORMANCE BREAKDOWN ─────────── */}
      <div className="rounded-2xl border border-(--line) bg-(--panel) overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-(--line) bg-(--panel-soft)/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-(--foreground)">
              Event-Wise Revenue Breakdown ({TIME_RANGES.find((t) => t.key === selectedRange)?.label})
            </h2>
            <p className="text-xs text-(--muted) mt-0.5">
              Individual revenue, participant count, and paid conversion for every event.
            </p>
          </div>
          <Link href="/admin/events" className="btn btn-secondary h-8 px-3 text-xs w-fit">
            Manage All Events <ArrowUpRight className="h-3 w-3 ml-1" />
          </Link>
        </div>

        <div className="overflow-x-auto touch-pan-x" style={{ WebkitOverflowScrolling: "touch" }}>
          <table className="w-full min-w-140 sm:min-w-160 text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-(--line) bg-(--panel-soft)/70 text-[0.65rem] font-bold uppercase tracking-wider text-(--muted)">
                <th className="px-4 py-3">Event Name</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Revenue (₹)</th>
                <th className="px-4 py-3">Registrations</th>
                <th className="px-4 py-3">Paid / Unpaid</th>
                <th className="px-4 py-3">Conversion</th>
                <th className="px-4 py-3">Medal Deliveries</th>
                <th className="px-4 py-3">Revenue Share</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data?.eventBreakdown.map((ev) => (
                <tr key={ev.eventId} className="border-b border-(--line) last:border-b-0 hover:bg-(--panel-soft)/60 transition-colors">
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-(--foreground)">{ev.title}</p>
                    <p className="text-[0.65rem] text-(--muted) font-mono">/{ev.slug}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider ${
                        ev.status === "OPEN"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-slate-500/10 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {ev.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="font-bold font-mono text-amber-600 dark:text-amber-400 text-sm">
                      {formatInrFromPaise(ev.revenueInPaise)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-bold font-mono text-(--foreground)">
                    {ev.totalRegistrations}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-(--muted)">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{ev.paidCount} Paid</span>
                    {" · "}
                    <span className="text-amber-500">{ev.pendingCount} Pending</span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 rounded-full bg-(--line) overflow-hidden">
                        <div
                          style={{ width: `${ev.conversionRate}%` }}
                          className="h-full bg-emerald-500 rounded-full"
                        />
                      </div>
                      <span className="font-mono text-xs font-bold">{ev.conversionRate}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    {ev.paidCount > 0 ? (
                      <div>
                        <div className="flex items-center gap-1.5 font-bold font-mono">
                          <span className="text-emerald-500">{ev.medalsDelivered ?? 0}</span>
                          <span className="text-(--muted)">/</span>
                          <span className="text-(--foreground)">{ev.paidCount}</span>
                          <span className="text-[10px] text-(--muted) font-normal">
                            ({ev.totalMedals ? Math.round(((ev.medalsDelivered ?? 0) / ev.totalMedals) * 100) : 0}%)
                          </span>
                        </div>
                        <p className="text-[10px] text-(--muted) mt-0.5">
                          {ev.medalsDispatched ?? 0} in-transit · {ev.medalsPending ?? 0} pending
                        </p>
                      </div>
                    ) : (
                      <span className="text-(--muted) text-xs">No orders</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-(--muted)">
                    {ev.sharePercent}%
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link
                      href={`/admin/events/${ev.eventId}`}
                      className="text-xs font-bold text-(--sage) hover:underline inline-flex items-center gap-1"
                    >
                      Manage <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── COLLABORATORS & COMMISSION TRACKING ─────────────── */}
      <div className="rounded-2xl border border-(--line) bg-(--panel) overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-(--line) bg-(--panel-soft)/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-orange-500" />
              <h2 className="text-base font-bold text-(--foreground)">
                Collaborators &amp; Commission Tracking
              </h2>
            </div>
            <p className="text-xs text-(--muted) mt-0.5">
              Zero-discount affiliate links, live conversions, and one-time post-event commission settlement.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/partners" className="btn btn-secondary h-8 px-3 text-xs w-fit">
              Manage &amp; Settle <ArrowUpRight className="h-3 w-3 ml-1" />
            </Link>
          </div>
        </div>

        {collaborators.length === 0 ? (
          <div className="p-6 text-center text-xs text-(--muted)">
            No active collaborators configured yet.{" "}
            <Link href="/admin/partners" className="font-bold text-(--sage) hover:underline">
              Add a collaborator
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 border-b border-(--line) bg-(--panel-soft)/25">
              <div>
                <div className="text-[11px] font-semibold text-(--muted)">Collaborators</div>
                <div className="mt-0.5 text-lg font-black text-(--foreground)">{collaborators.length}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-(--muted)">Tracked Clicks</div>
                <div className="mt-0.5 text-lg font-black text-(--foreground)">
                  {collaborators.reduce((sum, p) => sum + p.clickCount, 0)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-(--muted)">Paid / Unpaid Conversions</div>
                <div className="mt-0.5 text-lg font-black text-emerald-600 dark:text-emerald-400">
                  {collaborators.reduce((sum, p) => sum + p.metrics.paidCount, 0)}{" "}
                  <span className="text-xs font-semibold text-amber-500">
                    / {collaborators.reduce((sum, p) => sum + p.metrics.unpaidCount, 0)} unpaid
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-(--muted)">Gross Referred Sales</div>
                <div className="mt-0.5 text-lg font-black font-mono text-(--foreground)">
                  {formatInrFromPaise(collaborators.reduce((sum, p) => sum + p.metrics.grossPaidPaise, 0))}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-(--muted)">Commission Payable / Settled</div>
                <div className="mt-0.5 text-lg font-black font-mono text-orange-600 dark:text-orange-400">
                  {formatInrFromPaise(collaborators.reduce((sum, p) => sum + p.metrics.payableCommissionPaise, 0))}
                  <span className="ml-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    ({formatInrFromPaise(collaborators.reduce((sum, p) => sum + p.metrics.settledCommissionPaise, 0))} settled)
                  </span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto touch-pan-x" style={{ WebkitOverflowScrolling: "touch" }}>
              <table className="w-full min-w-160 text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-(--line) bg-(--panel-soft)/70 text-[0.65rem] font-bold uppercase tracking-wider text-(--muted)">
                    <th className="px-4 py-3">Collaborator</th>
                    <th className="px-4 py-3">Code &amp; Scope</th>
                    <th className="px-4 py-3">Clicks</th>
                    <th className="px-4 py-3">Paid / Unpaid</th>
                    <th className="px-4 py-3">Gross Sales</th>
                    <th className="px-4 py-3">Commission (Payable / Settled)</th>
                    <th className="px-4 py-3 text-right">Links &amp; Portal</th>
                  </tr>
                </thead>
                <tbody>
                  {collaborators.map((partner) => {
                    const portalPath = `/partner/${partner.portalToken}`;
                    const fullPortalUrl =
                      typeof window !== "undefined" ? `${window.location.origin}${portalPath}` : `https://www.runnerup.in${portalPath}`;
                    return (
                      <tr key={partner.id} className="border-b border-(--line) last:border-b-0 hover:bg-(--panel-soft)/50 transition-colors">
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-(--foreground)">{partner.name}</div>
                          <div className="text-[11px] text-orange-500 font-semibold">
                            {partner.instagramHandle}
                            {partner.phone ? <span className="text-(--muted) font-normal"> · {partner.phone}</span> : null}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-mono text-xs font-bold text-(--foreground)">
                            {partner.code} · {partner.commissionRatePct}%
                          </div>
                          {partner.excludedEventSlugs.length > 0 ? (
                            <div className="mt-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                              Excludes: {partner.excludedEventSlugs.join(", ")}
                            </div>
                          ) : (
                            <div className="mt-1 text-[10px] text-(--muted)">All events</div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono font-bold text-(--foreground)">
                          {partner.clickCount}
                          <div className="text-[10px] font-sans font-semibold text-sky-400">
                            {partner.metrics.checkoutOpenCount ?? partner.checkoutOpenCount ?? 0} checkout
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">{partner.metrics.paidCount} Paid</span>
                          {" · "}
                          <span className="text-amber-500">{partner.metrics.unpaidCount} Unpaid</span>
                          <div className="text-[10px] text-(--muted) mt-0.5">{partner.metrics.conversionRatePct}% conv.</div>
                        </td>
                        <td className="px-4 py-3.5 font-mono font-bold text-(--foreground)">
                          {formatInrFromPaise(partner.metrics.grossPaidPaise)}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <div className="font-mono font-bold text-orange-600 dark:text-orange-400">
                            {formatInrFromPaise(partner.metrics.payableCommissionPaise)} payable
                          </div>
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {formatInrFromPaise(partner.metrics.settledCommissionPaise)} settled
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void copyCollaboratorText(`promo:${partner.id}`, partner.promoLink)}
                              className="inline-flex items-center gap-1 rounded-lg border border-(--line) bg-(--panel-soft) px-2.5 py-1 text-[11px] font-semibold text-(--foreground) hover:border-orange-500/50 cursor-pointer"
                            >
                              {copiedKey === `promo:${partner.id}` ? (
                                <Check className="h-3 w-3 text-emerald-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {copiedKey === `promo:${partner.id}` ? "Copied Promo" : "Promo Link"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void copyCollaboratorText(`portal:${partner.id}`, fullPortalUrl)}
                              className="inline-flex items-center gap-1 rounded-lg border border-(--line) bg-(--panel-soft) px-2.5 py-1 text-[11px] font-semibold text-(--foreground) hover:border-sky-500/50 cursor-pointer"
                            >
                              {copiedKey === `portal:${partner.id}` ? (
                                <Check className="h-3 w-3 text-emerald-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {copiedKey === `portal:${partner.id}` ? "Copied Portal" : "Portal Link"}
                            </button>
                            <Link
                              href={portalPath}
                              target="_blank"
                              className="inline-flex items-center gap-1 rounded-lg border border-(--line) px-2 py-1 text-[11px] font-semibold text-(--sage) hover:underline"
                            >
                              Portal <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {(() => {
              const recentAttributed = collaborators
                .flatMap((partner) =>
                  partner.rows.map((row) => ({
                    ...row,
                    partnerName: partner.name,
                    partnerHandle: partner.instagramHandle,
                  }))
                )
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                .slice(0, 8);

              if (recentAttributed.length === 0) {
                return (
                  <div className="px-4 py-3 border-t border-(--line) bg-(--panel-soft)/25 text-xs text-(--muted)">
                    No referred registrations recorded yet. Live clicks, unpaid checkouts, paid conversions, and 10% commission payouts will appear here automatically.
                  </div>
                );
              }

              return (
                <div className="border-t border-(--line) p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-(--muted)">
                      Latest Referred Registrations ({recentAttributed.length})
                    </span>
                    <Link href="/admin/partners" className="text-xs font-bold text-(--sage) hover:underline">
                      Full Attribution Ledger →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {recentAttributed.map((row) => (
                      <div
                        key={row.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-(--line) bg-(--panel-soft)/40 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-(--foreground) truncate">
                            #{row.bibNumber} · {row.fullName || row.runnerName || row.participantLabel || "Runner"}{" "}
                            <span className="font-normal text-orange-500">via {row.partnerHandle}</span>
                          </div>
                          <div className="text-[11px] text-(--muted) truncate">
                            {row.eventTitle} · {row.distance} · {row.email || row.runnerEmail || "—"}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-(--foreground)">
                            {row.paymentStatus === "PAID"
                              ? `${formatInrFromPaise(row.amountPaidPaise)} (${formatInrFromPaise(row.commissionPaise)} comm.)`
                              : "UNPAID"}
                          </div>
                          <div className="text-[10px] text-(--muted)">{formatDateTime(row.createdAt)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </div>

      {/* ── TRAFFIC SOURCES & ATTRIBUTION SUMMARY ───────────── */}
      <AdminPanel
        title="Traffic Sources & Ad Attribution"
        subtitle="Where registrations and paid orders originated (UTM, Meta fbclid, Google gclid, Partner links)"
        action={
          <Link className="admin-link" href="/admin/registrations">
            Filter in Registrations
          </Link>
        }
      >
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
          {TRAFFIC_CHANNEL_ORDER.map((channelKey) => {
            const meta = TRAFFIC_CHANNEL_META[channelKey];
            const bucket = data?.trafficBreakdown?.[channelKey] ?? { total: 0, paid: 0 };
            return (
              <div
                key={channelKey}
                className="rounded-xl border border-(--border) bg-(--surface) px-3 py-2.5 flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-(--muted)">
                  <span className={`h-2 w-2 rounded-full shrink-0 ${meta.dotClass}`} />
                  <span className="truncate" title={meta.label}>
                    {meta.shortLabel}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-extrabold font-mono text-(--foreground)">
                    {bucket.paid}
                    <span className="text-[11px] font-normal text-(--muted) ml-1">paid</span>
                  </span>
                  <span className="text-[11px] font-mono text-(--muted)">{bucket.total} reg</span>
                </div>
              </div>
            );
          })}
        </div>
      </AdminPanel>

      {/* ── RECENT REGISTRATIONS & RECENT PAYMENTS SPLIT ───────── */}
      <div className="admin-split">
        <AdminPanel
          fill
          action={
            <Link className="admin-link" href="/admin/registrations">
              View all
            </Link>
          }
          title="Recent registrations"
          subtitle="Latest runners who joined"
        >
          {data?.recentRegistrations.length === 0 ? (
            <AdminEmpty>No registrations in this time window.</AdminEmpty>
          ) : (
            <div className="admin-list is-stretch">
              {data?.recentRegistrations.map((row) => (
                <Link className="admin-list-item" href={`/admin/registrations/${row.id}`} key={row.id}>
                  <div>
                    <div className="title flex items-center gap-2">
                      <CustomerStatusDot
                        isPaid={
                          row.payment?.status === "PAID" ||
                          row.status === "CONFIRMED" ||
                          row.status === "COMPLETED"
                        }
                      />
                      <span>{row.user.name}</span>
                    </div>
                    <div className="sub pl-4.5 flex flex-wrap items-center gap-1.5">
                      <span>{row.event.title} · {row.distance} · {row.bibNumber}</span>
                      <ActivityTypeBadge activityType={row.activityType} compact />
                      <TrafficSourceBadge compact source={row} />
                    </div>
                  </div>
                  <div className="right">
                    <span className="badge">{row.status}</span>
                    <div className="sub" style={{ marginTop: "0.35rem" }}>
                      {formatDateTime(row.registeredAt)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </AdminPanel>

        <AdminPanel
          fill
          action={
            <Link className="admin-link" href="/admin/payments">
              View all
            </Link>
          }
          title="Recent payments"
          subtitle="Latest successful transactions"
        >
          {data?.recentPayments.length === 0 ? (
            <AdminEmpty>No payments in this time window.</AdminEmpty>
          ) : (
            <div className="admin-list is-stretch">
              {data?.recentPayments.map((row) => (
                <div className="admin-list-item" key={row.id}>
                  <div>
                    <div className="title flex items-center gap-2">
                      <CustomerStatusDot isPaid={row.status === "PAID"} />
                      <span>{row.registration.user.name}</span>
                    </div>
                    <div className="sub pl-4.5 flex flex-wrap items-center gap-1.5">
                      <span>{row.registration.event.title} · {row.registration.bibNumber}</span>
                      <TrafficSourceBadge compact source={row.registration} />
                    </div>
                  </div>
                  <div className="right">
                    <div className="title font-bold text-emerald-600 dark:text-emerald-400">
                      {formatInrFromPaise(row.amountInPaise)}
                    </div>
                    <div style={{ marginTop: "0.35rem" }}>
                      <span className="badge">{row.status}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </AdminPanel>
      </div>
    </div>
  );
}
