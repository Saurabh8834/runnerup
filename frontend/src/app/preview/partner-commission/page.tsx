"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Filter,
  IndianRupee,
  Link2,
  Lock,
  MousePointerClick,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";

type AttributionRow = {
  id: string;
  bibNumber: string;
  firstName: string;
  fullName: string;
  email: string;
  phone: string;
  eventTitle: string;
  eventSlug: string;
  distance: string;
  amountPaidRupees: number;
  paymentStatus: "PAID" | "PENDING_PAYMENT";
  razorpayPaymentId: string | null;
  commissionRatePct: number;
  commissionRupees: number;
  payoutStatus: "PAYABLE" | "SETTLED" | "NOT_ELIGIBLE";
  sourceDetail: string;
  createdAtIst: string;
};

const INITIAL_ROWS: AttributionRow[] = [
  {
    id: "att_1",
    bibNumber: "2879",
    firstName: "Rohan K.",
    fullName: "Rohan Kulkarni",
    email: "rohan.kulkarni@gmail.com",
    phone: "+919820441122",
    eventTitle: "Kinetic Run Virtual Challenge 2026",
    eventSlug: "kinetic-run-virtual-challenge-2026",
    distance: "10 km",
    amountPaidRupees: 499,
    paymentStatus: "PAID",
    razorpayPaymentId: "pay_UCx89aLm21Qr4K",
    commissionRatePct: 10,
    commissionRupees: 49.9,
    payoutStatus: "PAYABLE",
    sourceDetail: "Instagram Bio (?ref=FITINDIA10)",
    createdAtIst: "13 Dec 2026, 03:42 pm IST",
  },
  {
    id: "att_2",
    bibNumber: "2874",
    firstName: "Sneha M.",
    fullName: "Sneha Menon",
    email: "sneha.menon94@gmail.com",
    phone: "+919741223344",
    eventTitle: "Kinetic Run Virtual Challenge 2026",
    eventSlug: "kinetic-run-virtual-challenge-2026",
    distance: "5 km",
    amountPaidRupees: 499,
    paymentStatus: "PAID",
    razorpayPaymentId: "pay_UCw19kPp08Wz1B",
    commissionRatePct: 10,
    commissionRupees: 49.9,
    payoutStatus: "PAYABLE",
    sourceDetail: "Instagram Story Swipe (?ref=FITINDIA10)",
    createdAtIst: "13 Dec 2026, 02:18 pm IST",
  },
  {
    id: "att_3",
    bibNumber: "2869",
    firstName: "Arjun V.",
    fullName: "Arjun Verma",
    email: "arjun.verma@outlook.com",
    phone: "+919811998877",
    eventTitle: "Kinetic Run Virtual Challenge 2026",
    eventSlug: "kinetic-run-virtual-challenge-2026",
    distance: "21 km",
    amountPaidRupees: 499,
    paymentStatus: "PENDING_PAYMENT",
    razorpayPaymentId: null,
    commissionRatePct: 10,
    commissionRupees: 0,
    payoutStatus: "NOT_ELIGIBLE",
    sourceDetail: "Instagram Reel (?ref=FITINDIA10)",
    createdAtIst: "13 Dec 2026, 01:05 pm IST",
  },
  {
    id: "att_4",
    bibNumber: "2861",
    firstName: "Priya N.",
    fullName: "Priya Nair",
    email: "priya.nair@gmail.com",
    phone: "+919447112200",
    eventTitle: "Farmers Day Virtual Challenge 2026",
    eventSlug: "farmers-day-virtual-challenge-2026",
    distance: "5 km",
    amountPaidRupees: 499,
    paymentStatus: "PAID",
    razorpayPaymentId: "pay_UCt01mNn92Lp7X",
    commissionRatePct: 10,
    commissionRupees: 49.9,
    payoutStatus: "PAYABLE",
    sourceDetail: "YouTube Shorts (?ref=FITINDIA10)",
    createdAtIst: "12 Dec 2026, 08:49 pm IST",
  },
  {
    id: "att_5",
    bibNumber: "2848",
    firstName: "Vikram S.",
    fullName: "Vikram Singh",
    email: "vikram.singh.run@gmail.com",
    phone: "+919958110099",
    eventTitle: "Kinetic Run Virtual Challenge 2026",
    eventSlug: "kinetic-run-virtual-challenge-2026",
    distance: "10 km",
    amountPaidRupees: 499,
    paymentStatus: "PAID",
    razorpayPaymentId: "pay_UCq44zRt55Kl2M",
    commissionRatePct: 10,
    commissionRupees: 49.9,
    payoutStatus: "SETTLED",
    sourceDetail: "Instagram Bio (?ref=FITINDIA10)",
    createdAtIst: "12 Dec 2026, 05:14 pm IST",
  },
  {
    id: "att_6",
    bibNumber: "2841",
    firstName: "Meera P.",
    fullName: "Meera Patel",
    email: "meera.patel@gmail.com",
    phone: "+919825012345",
    eventTitle: "Farmers Day Virtual Challenge 2026",
    eventSlug: "farmers-day-virtual-challenge-2026",
    distance: "3 km",
    amountPaidRupees: 499,
    paymentStatus: "PAID",
    razorpayPaymentId: "pay_UCp72qVb33Jh8N",
    commissionRatePct: 10,
    commissionRupees: 49.9,
    payoutStatus: "SETTLED",
    sourceDetail: "WhatsApp Community (?ref=FITINDIA10)",
    createdAtIst: "12 Dec 2026, 11:30 am IST",
  },
];

type TabView = "partner" | "admin" | "flow";

export default function PartnerCommissionPreviewPage() {
  const [activeTab, setActiveTab] = useState<TabView>("partner");
  const [partnerCode, setPartnerCode] = useState("FITINDIA10");
  const [partnerName, setPartnerName] = useState("FitIndia Run Club (@fitindia_run)");
  const [commissionPct, setCommissionPct] = useState(10);
  const [selectedEvent, setSelectedEvent] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "PAID" | "PENDING_PAYMENT">("all");
  const [rows, setRows] = useState<AttributionRow[]>(INITIAL_ROWS);
  const [linkClicks, setLinkClicks] = useState(142);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [simNote, setSimNote] = useState<string | null>(null);

  const cleanCode = partnerCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "FITINDIA10";
  const trackingLink = `https://www.runnerup.in/events/kinetic-run-virtual-challenge-2026?ref=${cleanCode}`;
  const partnerPortalLink = `https://www.runnerup.in/partner/${cleanCode.toLowerCase()}-8f3a9c`;

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (selectedEvent !== "all" && r.eventSlug !== selectedEvent) return false;
      if (statusFilter !== "all" && r.paymentStatus !== statusFilter) return false;
      return true;
    });
  }, [rows, selectedEvent, statusFilter]);

  const metrics = useMemo(() => {
    const paid = filteredRows.filter((r) => r.paymentStatus === "PAID");
    const unpaid = filteredRows.filter((r) => r.paymentStatus === "PENDING_PAYMENT");
    const grossRevenue = paid.reduce((acc, r) => acc + r.amountPaidRupees, 0);
    const totalCommission = paid.reduce((acc, r) => acc + Number(((r.amountPaidRupees * commissionPct) / 100).toFixed(2)), 0);
    const payableCommission = paid
      .filter((r) => r.payoutStatus === "PAYABLE")
      .reduce((acc, r) => acc + Number(((r.amountPaidRupees * commissionPct) / 100).toFixed(2)), 0);
    const settledCommission = paid
      .filter((r) => r.payoutStatus === "SETTLED")
      .reduce((acc, r) => acc + Number(((r.amountPaidRupees * commissionPct) / 100).toFixed(2)), 0);
    return {
      totalStarted: filteredRows.length,
      paidCount: paid.length,
      unpaidCount: unpaid.length,
      grossRevenue,
      totalCommission,
      payableCommission,
      settledCommission,
      conversionRate: linkClicks > 0 ? ((paid.length / linkClicks) * 100).toFixed(1) : "0.0",
    };
  }, [filteredRows, commissionPct, linkClicks]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  function simulateClickOnly() {
    setLinkClicks((c) => c + 1);
    setSimNote(`Simulated 1 link click on ?ref=${cleanCode} (30-day attribution cookie saved, user pays full ₹499).`);
  }

  function simulateUnpaidAttempt() {
    const nextBib = String(2880 + rows.length);
    const newRow: AttributionRow = {
      id: `att_${Date.now()}`,
      bibNumber: nextBib,
      firstName: "Karan D.",
      fullName: "Karan Deshmukh",
      email: "karan.deshmukh@gmail.com",
      phone: "+919822001122",
      eventTitle: "Kinetic Run Virtual Challenge 2026",
      eventSlug: "kinetic-run-virtual-challenge-2026",
      distance: "10 km",
      amountPaidRupees: 499,
      paymentStatus: "PENDING_PAYMENT",
      razorpayPaymentId: null,
      commissionRatePct: commissionPct,
      commissionRupees: 0,
      payoutStatus: "NOT_ELIGIBLE",
      sourceDetail: `Instagram Story (?ref=${cleanCode})`,
      createdAtIst: "Just now (Live Simulation)",
    };
    setLinkClicks((c) => c + 1);
    setRows((prev) => [newRow, ...prev]);
    setSimNote(`Simulated unpaid registration Bib #${nextBib} — tracked in funnel, ₹0 commission until payment succeeds.`);
  }

  function simulatePaidConversion() {
    const nextBib = String(2880 + rows.length);
    const comm = Number(((499 * commissionPct) / 100).toFixed(2));
    const newRow: AttributionRow = {
      id: `att_${Date.now()}`,
      bibNumber: nextBib,
      firstName: "Ananya R.",
      fullName: "Ananya Rao",
      email: "ananya.rao21@gmail.com",
      phone: "+919845019283",
      eventTitle: "Kinetic Run Virtual Challenge 2026",
      eventSlug: "kinetic-run-virtual-challenge-2026",
      distance: "10 km",
      amountPaidRupees: 499,
      paymentStatus: "PAID",
      razorpayPaymentId: `pay_SIM${Math.floor(100000 + Math.random() * 899999)}`,
      commissionRatePct: commissionPct,
      commissionRupees: comm,
      payoutStatus: "PAYABLE",
      sourceDetail: `Instagram Bio (?ref=${cleanCode})`,
      createdAtIst: "Just now (Live Simulation)",
    };
    setLinkClicks((c) => c + 1);
    setRows((prev) => [newRow, ...prev]);
    setSimNote(`Simulated ₹499 Razorpay payment for Bib #${nextBib} — +₹${comm.toFixed(2)} (${commissionPct}%) credited to ${cleanCode}!`);
  }

  function togglePayoutStatus(id: string) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id || r.paymentStatus !== "PAID") return r;
        return { ...r, payoutStatus: r.payoutStatus === "PAYABLE" ? "SETTLED" : "PAYABLE" };
      }),
    );
  }

  function markAllPayableSettled() {
    setRows((prev) =>
      prev.map((r) => (r.paymentStatus === "PAID" && r.payoutStatus === "PAYABLE" ? { ...r, payoutStatus: "SETTLED" } : r)),
    );
    setSimNote("Marked all pending payable commissions as SETTLED.");
  }

  function downloadCsv() {
    const headers = [
      "Bib",
      "Participant Name",
      "Email",
      "Phone",
      "Event",
      "Distance",
      "Amount Paid (Rs)",
      "Payment Status",
      "Razorpay Payment ID",
      "Commission %",
      "Commission (Rs)",
      "Payout Status",
      "Attribution Source",
      "Created At",
    ];
    const lines = [
      headers.join(","),
      ...filteredRows.map((r) => {
        const comm = r.paymentStatus === "PAID" ? ((r.amountPaidRupees * commissionPct) / 100).toFixed(2) : "0.00";
        return [
          r.bibNumber,
          `"${r.fullName}"`,
          r.email,
          r.phone,
          `"${r.eventTitle}"`,
          `"${r.distance}"`,
          r.amountPaidRupees,
          r.paymentStatus,
          r.razorpayPaymentId || "",
          commissionPct,
          comm,
          r.payoutStatus,
          `"${r.sourceDetail}"`,
          `"${r.createdAtIst}"`,
        ].join(",");
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `runnerup_partner_${cleanCode}_commissions.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#090d12] text-slate-100">
      {/* Top Preview Bar */}
      <div className="border-b border-slate-800/80 bg-[#0d131c]/95 backdrop-blur sticky top-0 z-30">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Admin
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-orange-500/15 border border-orange-500/40 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-orange-400">
                  Live Local Preview
                </span>
                <span className="text-xs text-slate-400">Zero-Discount Collaborator Attribution</span>
              </div>
              <h1 className="text-base font-bold text-white sm:text-lg">
                10% Partner Commission Tracker (No User Discount)
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("partner")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                activeTab === "partner" ? "bg-orange-600 text-white shadow" : "text-slate-400 hover:text-white"
              }`}
            >
              1. Collaborator View
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("admin")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                activeTab === "admin" ? "bg-orange-600 text-white shadow" : "text-slate-400 hover:text-white"
              }`}
            >
              2. Your Admin View
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("flow")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                activeTab === "flow" ? "bg-orange-600 text-white shadow" : "text-slate-400 hover:text-white"
              }`}
            >
              3. How Attribution Works
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {/* Interactive Live Simulator Strip */}
        <div className="rounded-2xl border border-orange-500/30 bg-gradient-to-r from-orange-950/40 via-slate-900 to-slate-900 p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-400">
                <Sparkles className="h-3.5 w-3.5" /> Interactive Sandbox Controls
              </div>
              <p className="text-xs text-slate-300">
                Test how a link click, an unpaid signup, or a full-price <strong className="text-white">₹499</strong> payment updates both dashboards in real time (zero discount shown to runners).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={simulateClickOnly}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:border-slate-500 cursor-pointer"
              >
                <MousePointerClick className="h-3.5 w-3.5 text-sky-400" /> +1 Link Click
              </button>
              <button
                type="button"
                onClick={simulateUnpaidAttempt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
              >
                <Clock className="h-3.5 w-3.5" /> +1 Unpaid Entry (₹0)
              </button>
              <button
                type="button"
                onClick={simulatePaidConversion}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-emerald-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> +1 Paid ₹499 (+₹{((499 * commissionPct) / 100).toFixed(2)})
              </button>
            </div>
          </div>
          {simNote && (
            <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-300 flex items-center justify-between gap-2">
              <span>✓ {simNote}</span>
              <button type="button" onClick={() => setSimNote(null)} className="text-slate-400 hover:text-white cursor-pointer">
                Dismiss
              </button>
            </div>
          )}
        </div>

        {/* Partner Link & Config Card */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#111827] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    <BadgeCheck className="h-3 w-3" /> Active Partner
                  </span>
                  <span className="text-xs text-slate-400">User Discount: <strong className="text-white">₹0 (Full ₹499 Price)</strong></span>
                </div>
                <h2 className="mt-1.5 text-lg font-bold text-white">{partnerName}</h2>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-right">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Commission Rate</div>
                <div className="text-lg font-black text-orange-400">{commissionPct}% per Paid Entry</div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Collaborator Promotional Link (Share in Reels / Bio / WhatsApp — No Coupon Needed)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <div className="flex-1 truncate rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-xs text-sky-300">
                    {trackingLink}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText("promo", trackingLink)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-orange-500 cursor-pointer shrink-0"
                  >
                    {copiedKey === "promo" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === "promo" ? "Copied" : "Copy Link"}
                  </button>
                </div>
              </div>

              {activeTab === "admin" && (
                <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400">Partner Name</label>
                    <input
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400">Tracking Code (?ref=)</label>
                    <input
                      value={partnerCode}
                      onChange={(e) => setPartnerCode(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs uppercase text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400">Commission %</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={commissionPct}
                      onChange={(e) => setCommissionPct(Math.max(1, Math.min(50, Number(e.target.value) || 10)))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Partner Read-Only Portal Share Card */}
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <Lock className="h-3.5 w-3.5" /> Partner Live Portal Link
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Share this private read-only URL with your collaborator so they can track live conversions &amp; payouts without seeing customer emails/phones.
              </p>
              <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] text-slate-300 break-all">
                {partnerPortalLink}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => copyText("portal", partnerPortalLink)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:border-slate-500 cursor-pointer"
              >
                {copiedKey === "portal" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedKey === "portal" ? "Portal URL Copied" : "Copy Partner URL"}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab(activeTab === "partner" ? "admin" : "partner")}
                className="inline-flex items-center gap-1 rounded-xl border border-orange-500/40 bg-orange-500/10 px-3 py-2 text-xs font-bold text-orange-300 hover:bg-orange-500/20 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" /> {activeTab === "partner" ? "Admin View" : "Partner View"}
              </button>
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div className="text-[11px] font-semibold text-slate-400">Link Clicks</div>
            <div className="mt-1 text-2xl font-black text-white">{linkClicks}</div>
            <div className="mt-1 text-[11px] text-sky-400">30-day window</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div className="text-[11px] font-semibold text-slate-400">Paid Conversions</div>
            <div className="mt-1 text-2xl font-black text-emerald-400">{metrics.paidCount}</div>
            <div className="mt-1 text-[11px] text-slate-400">{metrics.conversionRate}% click-to-paid</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div className="text-[11px] font-semibold text-slate-400">Unpaid / Dropped</div>
            <div className="mt-1 text-2xl font-black text-amber-400">{metrics.unpaidCount}</div>
            <div className="mt-1 text-[11px] text-slate-400">₹0 commission</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-4">
            <div className="text-[11px] font-semibold text-slate-400">Gross Paid Revenue</div>
            <div className="mt-1 text-2xl font-black text-white">₹{metrics.grossRevenue.toLocaleString("en-IN")}</div>
            <div className="mt-1 text-[11px] text-slate-400">Full ticket price</div>
          </div>
          <div className="rounded-2xl border border-orange-500/40 bg-orange-950/20 p-4">
            <div className="text-[11px] font-semibold text-orange-300">Payable ({commissionPct}%)</div>
            <div className="mt-1 text-2xl font-black text-orange-400">₹{metrics.payableCommission.toFixed(2)}</div>
            <div className="mt-1 text-[11px] text-orange-300/80">Pending payout</div>
          </div>
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4">
            <div className="text-[11px] font-semibold text-emerald-300">Settled So Far</div>
            <div className="mt-1 text-2xl font-black text-emerald-400">₹{metrics.settledCommission.toFixed(2)}</div>
            <div className="mt-1 text-[11px] text-emerald-300/80">Total: ₹{metrics.totalCommission.toFixed(2)}</div>
          </div>
        </div>

        {/* Main Tab Content */}
        {activeTab === "flow" ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6 space-y-6">
            <div>
              <h3 className="text-base font-bold text-white">How Zero-Discount Tracking Works End-to-End</h3>
              <p className="mt-1 text-xs text-slate-400">
                Clean, tamper-proof attribution without giving any coupon or discount to the participant.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              {[
                {
                  step: "STEP 1",
                  title: "Collaborator Shares Link",
                  desc: `They post runnerup.in/events/...?ref=${cleanCode} in Instagram bio, Stories, Reels, or WhatsApp.`,
                  badge: "Zero Coupon Friction",
                },
                {
                  step: "STEP 2",
                  title: "Silent 30-Day Cookie",
                  desc: `Frontend captures ?ref=${cleanCode} into localStorage + cookie. Works even if the user explores other pages first.`,
                  badge: "Works for Guests Too",
                },
                {
                  step: "STEP 3",
                  title: "Full Price Registration",
                  desc: "User pays full ₹499 via Razorpay. Backend stores affiliateCode directly on the Registration row.",
                  badge: "₹0 User Discount",
                },
                {
                  step: "STEP 4",
                  title: "Verified Commission",
                  desc: `Only when payment.status === "PAID" does ${commissionPct}% (₹${((499 * commissionPct) / 100).toFixed(2)}) unlock on both dashboards.`,
                  badge: "No Unpaid Abuse",
                },
              ].map((card) => (
                <div key={card.step} className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black tracking-widest text-orange-400">{card.step}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                      {card.badge}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-white">{card.title}</div>
                  <p className="text-xs leading-relaxed text-slate-400">{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-[#111827] overflow-hidden">
            {/* Table Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {activeTab === "partner"
                    ? "Collaborator Live Ledger (Runner PII Masked)"
                    : "Admin Full Attribution & Payout Ledger"}
                </h3>
                <p className="text-xs text-slate-400">
                  {activeTab === "partner"
                    ? "Only first name & initial + Bib No. are visible to the collaborator."
                    : "Includes full runner email, phone, Razorpay Payment ID, and payout settlement controls."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedEvent}
                  onChange={(e) => setSelectedEvent(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="all">All Events</option>
                  <option value="kinetic-run-virtual-challenge-2026">Kinetic Run 2026</option>
                  <option value="farmers-day-virtual-challenge-2026">Farmers Day 2026</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "all" | "PAID" | "PENDING_PAYMENT")}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="PAID">Paid Only (Commissionable)</option>
                  <option value="PENDING_PAYMENT">Unpaid Only</option>
                </select>
                {activeTab === "admin" && (
                  <>
                    <button
                      type="button"
                      onClick={markAllPayableSettled}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      <Wallet className="h-3.5 w-3.5" /> Mark All Settled
                    </button>
                    <button
                      type="button"
                      onClick={downloadCsv}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-slate-500 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" /> Export CSV
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Bib #</th>
                    <th className="px-4 py-3">Participant</th>
                    {activeTab === "admin" && <th className="px-4 py-3">Contact &amp; Razorpay</th>}
                    <th className="px-4 py-3">Event &amp; Distance</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Paid</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">{commissionPct}% Comm.</th>
                    <th className="px-4 py-3">Payout</th>
                    <th className="px-4 py-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredRows.map((r) => {
                    const comm =
                      r.paymentStatus === "PAID" ? Number(((r.amountPaidRupees * commissionPct) / 100).toFixed(2)) : 0;
                    return (
                      <tr key={r.id} className="hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-mono font-bold text-white">#{r.bibNumber}</td>
                        <td className="px-4 py-3 font-semibold text-white">
                          {activeTab === "partner" ? r.firstName : r.fullName}
                        </td>
                        {activeTab === "admin" && (
                          <td className="px-4 py-3">
                            <div className="text-slate-200">{r.email}</div>
                            <div className="text-[11px] text-slate-400">
                              {r.phone} {r.razorpayPaymentId ? `· ${r.razorpayPaymentId}` : ""}
                            </div>
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <div className="text-slate-200">{r.eventTitle.replace(" Virtual Challenge 2026", "")}</div>
                          <div className="text-[11px] text-slate-400">{r.distance}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-300">{r.sourceDetail}</td>
                        <td className="px-4 py-3 font-semibold text-white">
                          {r.paymentStatus === "PAID" ? `₹${r.amountPaidRupees}` : "—"}
                        </td>
                        <td className="px-4 py-3">
                          {r.paymentStatus === "PAID" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                              PAID
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                              UNPAID
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-orange-400">
                          {r.paymentStatus === "PAID" ? `₹${comm.toFixed(2)}` : "₹0.00"}
                        </td>
                        <td className="px-4 py-3">
                          {r.paymentStatus !== "PAID" ? (
                            <span className="text-[11px] text-slate-500">—</span>
                          ) : activeTab === "admin" ? (
                            <button
                              type="button"
                              onClick={() => togglePayoutStatus(r.id)}
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                                r.payoutStatus === "SETTLED"
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                  : "bg-orange-500/20 text-orange-300 border border-orange-500/40"
                              }`}
                            >
                              {r.payoutStatus} (Toggle)
                            </button>
                          ) : (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                r.payoutStatus === "SETTLED"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-orange-500/20 text-orange-300"
                              }`}
                            >
                              {r.payoutStatus}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{r.createdAtIst}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
