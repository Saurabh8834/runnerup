"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { adminFetch, getFastAdminToken } from "../../../lib/admin-api";
import { AdminEmpty, AdminPageHeader } from "../ui";

type AdminPartnerRow = {
  id: string;
  bibNumber: string;
  fullName: string;
  email: string;
  phone: string;
  eventTitle: string;
  distance: string;
  amountPaidPaise: number;
  paymentStatus: "PAID" | "PENDING_PAYMENT";
  razorpayPaymentId: string | null;
  commissionRatePct: number;
  commissionPaise: number;
  attributionStatus: string;
  settledAt: string | null;
  settlementRef: string | null;
  attributionSource: string;
  createdAt: string;
};

type AdminEventBreakdown = {
  eventId: string;
  eventTitle: string;
  endsAt: string;
  isEventConcluded: boolean;
  paidCount: number;
  grossPaidPaise: number;
  payableCommissionPaise: number;
  settledCommissionPaise: number;
  settlementRef: string | null;
  settledAt: string | null;
  settlementState: "LOCKED_UNTIL_EVENT_ENDS" | "READY_FOR_ONE_TIME_SETTLEMENT" | "SETTLED" | "NO_PAYOUT_DUE";
};

type AdminPartner = {
  id: string;
  name: string;
  instagramHandle: string;
  code: string;
  portalToken: string;
  email?: string | null;
  phone?: string | null;
  commissionRatePct: number;
  settlementMode: string;
  excludedEventSlugs?: string[];
  promoLink?: string;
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
  eventBreakdown: AdminEventBreakdown[];
  rows: AdminPartnerRow[];
};

function formatInr(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export default function AdminPartnersPage() {
  const { getToken } = useAuth();
  const [partners, setPartners] = useState<AdminPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [settlingKey, setSettlingKey] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [commissionPct, setCommissionPct] = useState("10");
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getFastAdminToken(getToken);
      if (!token) return;
      const json = await adminFetch<{ data: AdminPartner[] }>("/api/admin/partners", token);
      setPartners(json.data || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load partners");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setMessage(null);
    setError(null);
    try {
      const token = await getFastAdminToken(getToken);
      if (!token) return;
      await adminFetch("/api/admin/partners", token, {
        method: "POST",
        body: JSON.stringify({
          name,
          instagramHandle,
          code: code || undefined,
          email: email || undefined,
          phone: phone || undefined,
          commissionRatePct: Number(commissionPct) || 10,
        }),
      });
      setName("");
      setInstagramHandle("");
      setCode("");
      setEmail("");
      setPhone("");
      setMessage("Collaborator partner created!");
      await load();
    } catch (err: any) {
      setError(err?.message || "Could not create partner");
    } finally {
      setCreating(false);
    }
  }

  async function handleSettle(partnerId: string, ev: AdminEventBreakdown) {
    if (!ev.isEventConcluded) {
      const ok = window.confirm(
        `${ev.eventTitle} has not concluded yet. One-time settlement is normally done after the event ends. Force settle anyway?`,
      );
      if (!ok) return;
    }
    const ref = window.prompt(
      `Enter UTR / payout reference for ${ev.eventTitle} (${formatInr(ev.payableCommissionPaise)}):`,
      `UTR-${Date.now()}`,
    );
    if (!ref) return;

    setSettlingKey(`${partnerId}_${ev.eventId}`);
    setError(null);
    setMessage(null);
    try {
      const token = await getFastAdminToken(getToken);
      if (!token) return;
      const json = await adminFetch<{ data: { settledCount: number; settledRupees: number; settlementRef: string } }>(
        `/api/admin/partners/${partnerId}/settle`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            eventId: ev.eventId,
            settlementRef: ref,
            forceBeforeEventEnd: !ev.isEventConcluded,
          }),
        },
      );
      setMessage(
        `Settled ${json.data.settledCount} paid entries (₹${json.data.settledRupees}) — Ref: ${json.data.settlementRef}`,
      );
      await load();
    } catch (err: any) {
      setError(err?.message || "Settlement failed");
    } finally {
      setSettlingKey(null);
    }
  }

  async function copy(key: string, val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        kicker="Growth"
        title="Collaborators & Commission Tracking"
        description="Zero-discount link attribution (?ref=CODE) with one-time post-event commission settlement."
        actions={
          <button type="button" onClick={() => void load()} className="btn btn-secondary h-9 text-xs gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      />

      {message && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-300">
          {error}
        </div>
      )}

      {/* Create Collaborator */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 space-y-4"
      >
        <div className="text-sm font-bold text-[var(--foreground)]">Add New Collaborator Partner</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <input
            required
            placeholder="Name (e.g. Uniform.cult)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input text-xs"
          />
          <input
            required
            placeholder="Instagram (@uniform.cult)"
            value={instagramHandle}
            onChange={(e) => setInstagramHandle(e.target.value)}
            className="input text-xs"
          />
          <input
            placeholder="Code (auto if blank)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="input text-xs font-mono uppercase"
          />
          <input
            type="email"
            placeholder="Email (optional)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input text-xs"
          />
          <input
            placeholder="Phone (optional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="input text-xs"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={50}
              value={commissionPct}
              onChange={(e) => setCommissionPct(e.target.value)}
              className="input w-20 text-xs"
              title="Commission %"
            />
            <button type="submit" disabled={creating} className="btn btn-primary flex-1 text-xs gap-1">
              <Plus className="h-3.5 w-3.5" /> {creating ? "Saving..." : "Add"}
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--muted)]">Loading partners...</div>
      ) : partners.length === 0 ? (
        <AdminEmpty>No partners yet. Add your first Instagram collaborator above.</AdminEmpty>
      ) : (
        <div className="space-y-6">
          {partners.map((p) => {
            const isKineticEligible = !(p.excludedEventSlugs || []).some((s) =>
              s.toLowerCase().includes("kinetic"),
            );
            const promoUrl = `https://www.runnerup.in/events/${
              isKineticEligible ? "kinetic-run-virtual-challenge-2026" : "farmers-day-virtual-challenge-2026"
            }?ref=${p.code}`;
            const portalPath = `/partner/${p.portalToken}`;
            const portalFullUrl = `https://www.runnerup.in${portalPath}`;

            return (
              <div key={p.id} className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                        <BadgeCheck className="h-3 w-3" /> {p.commissionRatePct}% One-Time Post-Event
                      </span>
                      <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-sky-300">
                        {(p.excludedEventSlugs || []).length === 0
                          ? "Kinetic Run & All Open Events"
                          : "Farmers Day & Future (Kinetic Excluded)"}
                      </span>
                      <span className="font-mono text-xs text-[var(--muted)]">?ref={p.code}</span>
                    </div>
                    <h3 className="mt-1 text-lg font-bold text-[var(--foreground)]">
                      {p.name} <span className="text-sm font-medium text-orange-400">({p.instagramHandle})</span>
                    </h3>
                    {(p.email || p.phone) && (
                      <p className="text-xs text-[var(--muted)]">
                        {[p.email, p.phone].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void copy(`promo_${p.id}`, promoUrl)}
                      className="btn btn-secondary h-8 text-xs gap-1.5"
                    >
                      {copiedKey === `promo_${p.id}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy Promo Link
                    </button>
                    <button
                      type="button"
                      onClick={() => void copy(`portal_${p.id}`, portalFullUrl)}
                      className="btn btn-secondary h-8 text-xs gap-1.5"
                    >
                      {copiedKey === `portal_${p.id}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy Partner Portal URL
                    </button>
                    <a href={portalPath} target="_blank" rel="noopener noreferrer" className="btn btn-primary h-8 text-xs gap-1.5">
                      Open Portal <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                  <div className="rounded-xl bg-[var(--panel-soft)] p-3">
                    <div className="text-[11px] text-[var(--muted)]">Clicks / Opened</div>
                    <div className="text-lg font-bold">
                      {p.clickCount}{" "}
                      <span className="text-xs font-semibold text-sky-400">
                        / {p.metrics.checkoutOpenCount ?? p.checkoutOpenCount ?? 0} checkout
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--panel-soft)] p-3">
                    <div className="text-[11px] text-[var(--muted)]">Paid</div>
                    <div className="text-lg font-bold text-emerald-400">{p.metrics.paidCount}</div>
                  </div>
                  <div className="rounded-xl bg-[var(--panel-soft)] p-3">
                    <div className="text-[11px] text-[var(--muted)]">Unpaid</div>
                    <div className="text-lg font-bold text-amber-400">{p.metrics.unpaidCount}</div>
                  </div>
                  <div className="rounded-xl bg-[var(--panel-soft)] p-3">
                    <div className="text-[11px] text-[var(--muted)]">Gross Sales</div>
                    <div className="text-lg font-bold">{formatInr(p.metrics.grossPaidPaise)}</div>
                  </div>
                  <div className="rounded-xl bg-orange-500/10 border border-orange-500/30 p-3">
                    <div className="text-[11px] text-orange-300">Payable ({p.commissionRatePct}%)</div>
                    <div className="text-lg font-bold text-orange-400">{formatInr(p.metrics.payableCommissionPaise)}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3">
                    <div className="text-[11px] text-emerald-300">Settled</div>
                    <div className="text-lg font-bold text-emerald-400">{formatInr(p.metrics.settledCommissionPaise)}</div>
                  </div>
                </div>

                {/* One-Time Event Settlement Controls */}
                {p.eventBreakdown.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                      One-Time Event Settlement
                    </div>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      {p.eventBreakdown.map((ev) => (
                        <div
                          key={ev.eventId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--panel-soft)] px-4 py-3 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[var(--foreground)]">{ev.eventTitle}</div>
                            <div className="text-[11px] text-[var(--muted)]">
                              Paid: {ev.paidCount} · Payable: {formatInr(ev.payableCommissionPaise)} · Settled:{" "}
                              {formatInr(ev.settledCommissionPaise)}
                            </div>
                          </div>
                          {ev.payableCommissionPaise > 0 ? (
                            <button
                              type="button"
                              disabled={settlingKey === `${p.id}_${ev.eventId}`}
                              onClick={() => void handleSettle(p.id, ev)}
                              className="btn btn-primary h-8 text-xs gap-1.5"
                            >
                              <Wallet className="h-3.5 w-3.5" />
                              {ev.isEventConcluded ? "Settle One-Time Payout" : "Locked Until Event Ends"}
                            </button>
                          ) : (
                            <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                              {ev.settledCommissionPaise > 0 ? "SETTLED" : "NO PAYOUT DUE"}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Full Attributions Table */}
                {p.rows.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[var(--panel-soft)] text-[11px] uppercase text-[var(--muted)]">
                        <tr>
                          <th className="px-3 py-2.5">Bib</th>
                          <th className="px-3 py-2.5">Runner</th>
                          <th className="px-3 py-2.5">Contact</th>
                          <th className="px-3 py-2.5">Event / Dist</th>
                          <th className="px-3 py-2.5">Paid</th>
                          <th className="px-3 py-2.5">Commission</th>
                          <th className="px-3 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {p.rows.map((r) => (
                          <tr key={r.id}>
                            <td className="px-3 py-2 font-mono font-bold">#{r.bibNumber}</td>
                            <td className="px-3 py-2 font-semibold">{r.fullName}</td>
                            <td className="px-3 py-2 text-[var(--muted)]">
                              {r.email} · {r.phone}
                            </td>
                            <td className="px-3 py-2">
                              {r.eventTitle} ({r.distance})
                            </td>
                            <td className="px-3 py-2">{r.paymentStatus === "PAID" ? formatInr(r.amountPaidPaise) : "UNPAID"}</td>
                            <td className="px-3 py-2 font-bold text-orange-400">
                              {r.paymentStatus === "PAID" ? formatInr(r.commissionPaise) : "₹0"}
                            </td>
                            <td className="px-3 py-2">{r.attributionStatus}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
