"use client";

import { useAuth } from "@clerk/nextjs";
import {
  ArrowUpRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  IndianRupee,
  Medal,
  RefreshCw,
  Tag,
  Truck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  adminFetch,
  downloadAdminExport,
  formatDateTime,
  formatInrFromPaise,
  getFastAdminToken,
} from "../../../lib/admin-api";
import { useAdminEventScope } from "../admin-event-context";
import { AdminEmpty, AdminPageHeader, AdminPanel, CustomerStatusDot } from "../ui";

type OverviewResponse = {
  data: {
    stats: {
      revenueInPaise: number;
      registrations: number;
      confirmedRegs: number;
      pendingPayment: number;
      paidCount: number;
      avgOrderValueInr: number;
      conversionRate: number;
      pendingProofs: number;
      certificates: number;
      medalsDispatched?: number;
      medalsDelivered?: number;
      medalsPending: number;
    };
  };
};

type RegistrationRow = {
  id: string;
  bibNumber: string;
  distance: string;
  activityType?: string;
  status: string;
  proofStatus: string;
  registeredAt: string;
  shippingCity?: string;
  shippingState?: string;
  user: { name: string; email: string };
  payment?: { status: string; amountInPaise: number; paidAt?: string | null } | null;
};

type CouponRow = {
  id: string;
  code: string;
  discountPaise: number;
  maxRedemptions: number | null;
  redeemedCount: number;
  active: boolean;
};

const FARMERS_FALLBACK_ID = "cmx6gzakb0000dhdsih6eowz9";

export default function AdminFarmersDayPage() {
  const { getToken, isSignedIn } = useAuth();
  const { events, selectedEventId, setSelectedEventId } = useAdminEventScope();

  const farmersEvent = useMemo(
    () => events.find((e) => e.slug.includes("farmer") || e.title.toLowerCase().includes("farmer")),
    [events],
  );
  const farmersEventId = farmersEvent?.id || FARMERS_FALLBACK_ID;

  const [overview, setOverview] = useState<OverviewResponse["data"]["stats"] | null>(null);
  const [rows, setRows] = useState<RegistrationRow[]>([]);
  const [earlyCoupon, setEarlyCoupon] = useState<CouponRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auto-scope global AdminEventContext to Farmers Day on this workspace
  useEffect(() => {
    if (farmersEventId && selectedEventId !== farmersEventId) {
      setSelectedEventId(farmersEventId);
    }
  }, [farmersEventId, selectedEventId, setSelectedEventId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      const [ovRes, regRes, couponRes] = await Promise.all([
        adminFetch<OverviewResponse>(
          `/api/admin/overview?range=all&eventId=${encodeURIComponent(farmersEventId)}`,
          token,
        ),
        adminFetch<{ data: RegistrationRow[] }>(
          `/api/admin/registrations?eventId=${encodeURIComponent(farmersEventId)}&pageSize=100`,
          token,
        ),
        adminFetch<{ data: CouponRow[] }>("/api/admin/coupons", token).catch(() => ({ data: [] })),
      ]);

      setOverview(ovRes.data?.stats ?? null);
      setRows(regRes.data ?? []);
      setEarlyCoupon(
        (couponRes.data ?? []).find((c) => c.code.toUpperCase() === "EARLY100") ?? null,
      );
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Farmers Day data");
    } finally {
      setLoading(false);
    }
  }, [getToken, isSignedIn, farmersEventId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleExportExcel() {
    setExporting(true);
    try {
      const token = await getFastAdminToken(getToken, isSignedIn);
      await downloadAdminExport(
        `/api/admin/registrations/export?eventId=${encodeURIComponent(farmersEventId)}`,
        `farmers_day_2026_registrations_${new Date().toISOString().slice(0, 10)}.csv`,
        token,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  const distanceCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) {
      if (r.status === "CONFIRMED" || r.status === "COMPLETED") {
        map.set(r.distance, (map.get(r.distance) ?? 0) + 1);
      }
    }
    return Array.from(map.entries());
  }, [rows]);

  return (
    <div className="admin-stack">
      <AdminPageHeader
        kicker="Dedicated Challenge Hub"
        title="🌾 Farmers Day Virtual Challenge 2026"
        description="Isolated operations workspace · Challenge Window: 23–30 December 2026 · Proof Closes: 1 Jan 2027 · Entry ₹499"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/events/farmers-day-virtual-challenge-2026"
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary h-9 px-3 text-xs inline-flex items-center gap-1.5"
            >
              <span>Live Page</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={exporting}
              className="btn btn-secondary h-9 px-3 text-xs inline-flex items-center gap-1.5 text-emerald-400 border-emerald-500/30"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{exporting ? "Exporting..." : "Export CSV"}</span>
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="btn btn-primary h-9 px-3 text-xs inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-300">
          {error}
        </div>
      )}

      {/* ── Dedicated Event Identity & Quick Links Banner ── */}
      <div className="rounded-2xl border border-emerald-500/35 bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-transparent p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500 text-slate-950">
                🌾 Isolated Event Hub
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                🟢 Status: {farmersEvent?.status || "OPEN"}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-(--foreground) font-semibold">
                <Calendar className="h-3.5 w-3.5 text-amber-400" />
                23–30 December 2026
              </span>
            </div>
            <p className="text-xs text-(--muted)">
              Kit: Dual-Sided 3D Solid Metal Medal + Custom Keychain + Collectible Fridge Magnet + Bib + QR Certificate + Top 3 Podium Premium Hoodie.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            {[
              { label: "Registrations", href: "/admin/registrations" },
              { label: "Payments", href: "/admin/payments" },
              { label: "Proofs", href: "/admin/proofs" },
              { label: "Medals", href: "/admin/medals" },
              { label: "Certificates", href: "/admin/certificates" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-black/30 hover:bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 transition"
              >
                <span>{item.label}</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* ── 5 Isolated KPIs ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-emerald-400">
              Farmers Revenue
            </span>
            <IndianRupee className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-black tabular-nums text-(--foreground)">
            {formatInrFromPaise(overview?.revenueInPaise ?? 0)}
          </div>
          <p className="text-[0.65rem] text-(--muted) mt-0.5">
            Avg ₹{overview?.avgOrderValueInr ?? 0} / paid order
          </p>
        </div>

        <div className="rounded-2xl border border-(--line) bg-(--panel) p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-(--muted)">
              Registrations
            </span>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-black tabular-nums text-(--foreground)">
            {overview?.registrations ?? 0}
          </div>
          <p className="text-[0.65rem] text-(--muted) mt-0.5">
            {overview?.confirmedRegs ?? 0} paid · {overview?.pendingPayment ?? 0} pending
          </p>
        </div>

        <div className="rounded-2xl border border-(--line) bg-(--panel) p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-(--muted)">
              Proof Queue
            </span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-black tabular-nums text-(--foreground)">
            {overview?.pendingProofs ?? 0}
          </div>
          <p className="text-[0.65rem] text-(--muted) mt-0.5">
            {overview?.certificates ?? 0} certificates issued
          </p>
        </div>

        <div className="rounded-2xl border border-(--line) bg-(--panel) p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-(--muted)">
              Medal Boxes
            </span>
            <Medal className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-black tabular-nums text-(--foreground)">
            {(overview?.medalsDelivered ?? 0) + (overview?.medalsDispatched ?? 0)} / {overview?.confirmedRegs ?? 0}
          </div>
          <p className="text-[0.65rem] text-(--muted) mt-0.5">
            {overview?.medalsPending ?? 0} awaiting post-30 Dec dispatch
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.65rem] font-bold uppercase tracking-wider text-amber-400">
              EARLY100 Coupon
            </span>
            <Tag className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-black tabular-nums text-(--foreground)">
            {earlyCoupon?.redeemedCount ?? 0}
          </div>
          <p className="text-[0.65rem] text-(--muted) mt-0.5">
            {earlyCoupon ? (earlyCoupon.active ? `Active · ₹${Math.round(earlyCoupon.discountPaise / 100)} OFF` : "Closed") : "Not found"}
            {" · "}
            <Link href="/admin/coupons" className="text-amber-400 hover:underline">
              Manage →
            </Link>
          </p>
        </div>
      </div>

      {/* ── Distance & Kit Inventory Summary ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AdminPanel
          title="Confirmed Distance Mix"
          subtitle="Paid registrations split across Farmers Day distances"
        >
          {distanceCounts.length === 0 ? (
            <p className="text-xs text-(--muted) py-3">
              No confirmed Farmers Day registrations yet. Counts appear automatically as payments verify.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {distanceCounts.map(([dist, count]) => (
                <div
                  key={dist}
                  className="rounded-xl border border-(--line) bg-(--panel-soft) px-3 py-2.5 flex items-center justify-between"
                >
                  <span className="text-xs font-bold text-(--foreground)">{dist}</span>
                  <span className="text-sm font-black font-mono text-emerald-400">{count}</span>
                </div>
              ))}
            </div>
          )}
        </AdminPanel>

        <AdminPanel
          title="Finisher Box & Podium Inventory"
          subtitle="Physical kit obligations per confirmed participant"
        >
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-(--line) bg-(--panel-soft) p-3 flex items-center gap-2.5">
              <Medal className="h-4 w-4 text-amber-400 shrink-0" />
              <div>
                <div className="font-bold text-(--foreground)">3D Farmers Medals</div>
                <div className="text-(--muted)">{overview?.confirmedRegs ?? 0} needed</div>
              </div>
            </div>
            <div className="rounded-xl border border-(--line) bg-(--panel-soft) p-3 flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <div>
                <div className="font-bold text-(--foreground)">Keychain + Magnet</div>
                <div className="text-(--muted)">{overview?.confirmedRegs ?? 0} sets needed</div>
              </div>
            </div>
            <div className="rounded-xl border border-(--line) bg-(--panel-soft) p-3 flex items-center gap-2.5">
              <Award className="h-4 w-4 text-rose-400 shrink-0" />
              <div>
                <div className="font-bold text-(--foreground)">Top 3 Premium Hoodies</div>
                <div className="text-(--muted)">Podium winners post-30 Dec</div>
              </div>
            </div>
            <div className="rounded-xl border border-(--line) bg-(--panel-soft) p-3 flex items-center gap-2.5">
              <Truck className="h-4 w-4 text-sky-400 shrink-0" />
              <div>
                <div className="font-bold text-(--foreground)">Dispatch Window</div>
                <div className="text-(--muted)">Post 30 December 2026</div>
              </div>
            </div>
          </div>
        </AdminPanel>
      </div>

      {/* ── Isolated Farmers Day Registrations Table ── */}
      <AdminPanel
        title="Farmers Day Registrations"
        subtitle={`Showing ${rows.length} record${rows.length === 1 ? "" : "s"} strictly for Farmers Day Virtual Challenge 2026`}
      >
        {rows.length === 0 ? (
          <AdminEmpty>
            <div className="font-semibold text-(--foreground)">
              {loading ? "Loading Farmers Day registrations..." : "No Farmers Day registrations yet"}
            </div>
            <div className="text-xs text-(--muted) mt-1">
              Paid and pending checkouts for Farmers Day Virtual Challenge 2026 (23–30 Dec) will appear here in real time.
            </div>
          </AdminEmpty>
        ) : (
          <div className="table-wrap table-scroll">
            <table className="table-clean min-w-[720px]">
              <thead>
                <tr>
                  <th>Runner</th>
                  <th>Bib / Distance</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>City</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="strong">
                      <div className="font-semibold text-(--foreground) flex items-center gap-1.5">
                        <CustomerStatusDot
                          isPaid={
                            r.status === "CONFIRMED" ||
                            r.status === "COMPLETED" ||
                            r.payment?.status === "PAID"
                          }
                        />
                        <span>{r.user?.name}</span>
                      </div>
                      <div className="text-xs font-normal text-(--muted) pl-4.5">{r.user?.email}</div>
                    </td>
                    <td>
                      <div className="font-mono font-bold text-xs text-amber-400">{r.bibNumber}</div>
                      <div className="text-xs text-(--muted)">
                        {r.distance} {r.activityType ? `· ${r.activityType}` : ""}
                      </div>
                    </td>
                    <td>
                      <div className="font-mono font-bold text-xs">
                        {r.payment?.amountInPaise ? formatInrFromPaise(r.payment.amountInPaise) : "—"}
                      </div>
                      <div className="text-[11px] text-(--muted)">{r.payment?.status || "PENDING"}</div>
                    </td>
                    <td>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          r.status === "CONFIRMED" || r.status === "COMPLETED"
                            ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                            : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="text-xs text-(--muted)">
                      {[r.shippingCity, r.shippingState].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="text-xs text-(--muted)">{formatDateTime(r.registeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminPanel>
    </div>
  );
}
