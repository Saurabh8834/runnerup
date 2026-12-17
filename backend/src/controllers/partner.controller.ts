import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import type { AuthenticatedRequest } from "../middleware/clerk-auth.js";
import { writeAdminAudit } from "../services/admin-audit.service.js";
import { ApiError } from "../utils/api-error.js";
import { routeParam } from "../utils/params.js";
import { validateBody } from "../utils/validate.js";
import {
  generatePortalToken,
  isEventEligibleForPartner,
  maskRunnerName,
  normalizeAffiliateCode,
  resolveActivePartnerByCode,
} from "../services/partner.service.js";

const trackClickSchema = z.object({
  code: z.string().trim().min(2).max(60),
  eventSlug: z.string().trim().max(120).optional(),
  pathname: z.string().trim().max(300).optional(),
  stage: z.enum(["landing", "checkout"]).optional(),
});

const createPartnerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  instagramHandle: z.string().trim().min(2).max(80),
  code: z.string().trim().min(3).max(40).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(24).optional().or(z.literal("")),
  commissionRatePct: z.number().min(1).max(50).default(10),
  excludedEventSlugs: z.array(z.string().trim()).optional(),
});

const settlePartnerSchema = z.object({
  eventId: z.string().trim().optional(),
  settlementRef: z.string().trim().min(2).max(120).optional(),
  forceBeforeEventEnd: z.boolean().optional(),
});

function buildPartnerSummary(partner: any, includePii: boolean) {
  const now = new Date();
  const rawAttribs = Array.isArray(partner.attributions) ? partner.attributions : [];
  const attribs = rawAttribs.filter((a: any) =>
    isEventEligibleForPartner(partner, a.event?.slug || a.registration?.event?.slug),
  );

  const eventMap = new Map<string, any>();
  let paidCount = 0;
  let unpaidCount = 0;
  let grossPaidPaise = 0;
  let payableCommissionPaise = 0;
  let settledCommissionPaise = 0;

  const formattedRows = attribs.map((a: any) => {
    const reg = a.registration;
    const pay = reg?.payment;
    const ev = a.event || reg?.event;
    const isPaid =
      pay?.status === "PAID" || reg?.status === "CONFIRMED" || reg?.status === "COMPLETED";
    const amountPaidPaise = isPaid ? (pay?.amountInPaise ?? ev?.priceInPaise ?? 0) : 0;
    const commPaise =
      a.status === "VOID"
        ? 0
        : isPaid
          ? a.commissionPaise || Math.round((amountPaidPaise * a.commissionRateBps) / 10000)
          : 0;

    if (isPaid && a.status !== "VOID") {
      paidCount++;
      grossPaidPaise += amountPaidPaise;
      if (a.status === "SETTLED") {
        settledCommissionPaise += commPaise;
      } else {
        payableCommissionPaise += commPaise;
      }
    } else if (a.status !== "VOID") {
      unpaidCount++;
    }

    if (ev) {
      const evEnded = Boolean(ev.status === "COMPLETED" || (ev.endsAt && new Date(ev.endsAt) <= now));
      const existingEv = eventMap.get(ev.id) || {
        eventId: ev.id,
        eventTitle: ev.title,
        eventSlug: ev.slug,
        endsAt: ev.endsAt,
        eventStatus: ev.status,
        isEventConcluded: evEnded,
        paidCount: 0,
        unpaidCount: 0,
        grossPaidPaise: 0,
        payableCommissionPaise: 0,
        settledCommissionPaise: 0,
        settledAt: null as Date | null,
        settlementRef: null as string | null,
      };
      if (isPaid && a.status !== "VOID") {
        existingEv.paidCount++;
        existingEv.grossPaidPaise += amountPaidPaise;
        if (a.status === "SETTLED") {
          existingEv.settledCommissionPaise += commPaise;
          if (!existingEv.settledAt || (a.settledAt && new Date(a.settledAt) > new Date(existingEv.settledAt))) {
            existingEv.settledAt = a.settledAt;
            existingEv.settlementRef = a.settlementRef;
          }
        } else {
          existingEv.payableCommissionPaise += commPaise;
        }
      } else if (a.status !== "VOID") {
        existingEv.unpaidCount++;
      }
      eventMap.set(ev.id, existingEv);
    }

    const baseRow = {
      id: a.id,
      bibNumber: reg?.bibNumber || "—",
      participantLabel: maskRunnerName(reg?.shippingName || reg?.user?.name),
      eventId: ev?.id || a.eventId,
      eventTitle: ev?.title || "Event",
      eventSlug: ev?.slug || "",
      distance: reg?.distance || "—",
      activityType: reg?.activityType || "running",
      amountPaidPaise,
      paymentStatus: isPaid ? "PAID" : "PENDING_PAYMENT",
      commissionRatePct: Number((a.commissionRateBps / 100).toFixed(2)),
      commissionPaise: commPaise,
      attributionStatus: a.status,
      settledAt: a.settledAt,
      settlementRef: a.settlementRef,
      attributionSource: a.attributionSource || `Link (?ref=${a.code})`,
      createdAt: a.createdAt,
    };

    if (!includePii) return baseRow;

    return {
      ...baseRow,
      fullName: reg?.shippingName || reg?.user?.name || "Runner",
      email: reg?.user?.email || "—",
      phone: reg?.shippingPhone || reg?.user?.phone || "—",
      razorpayPaymentId: pay?.razorpayPaymentId || null,
      sourceUrl: a.sourceUrl || null,
    };
  });

  const eventBreakdown = Array.from(eventMap.values()).map((ev) => {
    let settlementState: "LOCKED_UNTIL_EVENT_ENDS" | "READY_FOR_ONE_TIME_SETTLEMENT" | "SETTLED" | "NO_PAYOUT_DUE" =
      "LOCKED_UNTIL_EVENT_ENDS";
    if (ev.payableCommissionPaise === 0 && ev.settledCommissionPaise > 0) {
      settlementState = "SETTLED";
    } else if (ev.payableCommissionPaise === 0) {
      settlementState = ev.isEventConcluded ? "NO_PAYOUT_DUE" : "LOCKED_UNTIL_EVENT_ENDS";
    } else if (ev.isEventConcluded) {
      settlementState = "READY_FOR_ONE_TIME_SETTLEMENT";
    }
    return { ...ev, settlementState };
  });

  const kineticEligible = isEventEligibleForPartner(partner, "kinetic-run-virtual-challenge-2026");
  const defaultEventSlug = kineticEligible
    ? "kinetic-run-virtual-challenge-2026"
    : "farmers-day-virtual-challenge-2026";

  return {
    id: partner.id,
    name: partner.name,
    instagramHandle: partner.instagramHandle,
    code: partner.code,
    portalToken: partner.portalToken,
    ...(includePii ? { email: partner.email, phone: partner.phone } : {}),
    commissionRatePct: Number((partner.commissionRateBps / 100).toFixed(2)),
    commissionRateBps: partner.commissionRateBps,
    settlementMode: partner.settlementMode,
    excludedEventSlugs: partner.excludedEventSlugs || [],
    promoLink: `https://www.runnerup.in/events/${defaultEventSlug}?ref=${partner.code}`,
    active: partner.active,
    clickCount: partner.clickCount,
    checkoutOpenCount: partner.checkoutOpenCount ?? 0,
    createdAt: partner.createdAt,
    metrics: {
      totalStarted: formattedRows.length,
      checkoutOpenCount: partner.checkoutOpenCount ?? 0,
      paidCount,
      unpaidCount,
      grossPaidPaise,
      payableCommissionPaise,
      settledCommissionPaise,
      totalCommissionPaise: payableCommissionPaise + settledCommissionPaise,
      conversionRatePct:
        partner.clickCount > 0 ? Number(((paidCount / partner.clickCount) * 100).toFixed(1)) : 0,
    },
    eventBreakdown,
    rows: formattedRows,
  };
}

export async function trackPartnerClick(request: Request, response: Response) {
  const payload = validateBody(trackClickSchema, request);
  const partner = await resolveActivePartnerByCode(payload.code);
  if (!partner) {
    return response.json({ data: { valid: false } });
  }

  const targetSlug = payload.eventSlug || payload.pathname || "";
  if (targetSlug && !isEventEligibleForPartner(partner, targetSlug)) {
    return response.json({
      data: {
        valid: true,
        excludedEvent: true,
        code: partner.code,
        instagramHandle: partner.instagramHandle,
      },
    });
  }

  const isCheckoutStage = payload.stage === "checkout";
  await prisma.affiliatePartner.update({
    where: { id: partner.id },
    data: isCheckoutStage
      ? { checkoutOpenCount: { increment: 1 } }
      : { clickCount: { increment: 1 } },
  });

  response.json({
    data: {
      valid: true,
      code: partner.code,
      instagramHandle: partner.instagramHandle,
    },
  });
}

export async function getPartnerPortalByToken(request: Request, response: Response) {
  const token = routeParam(request, "token").trim().replace(/\/+$/, "");
  const portalInclude = {
    attributions: {
      orderBy: { createdAt: "desc" as const },
      include: {
        event: { select: { id: true, title: true, slug: true, endsAt: true, status: true, priceInPaise: true } },
        registration: {
          select: {
            bibNumber: true,
            distance: true,
            activityType: true,
            status: true,
            shippingName: true,
            user: { select: { name: true } },
            payment: { select: { status: true, amountInPaise: true } },
          },
        },
      },
    },
  };

  let partner = await prisma.affiliatePartner.findUnique({
    where: { portalToken: token },
    include: portalInclude,
  });

  if (!partner && token) {
    partner = await prisma.affiliatePartner.findFirst({
      where: { portalToken: { equals: token, mode: "insensitive" } },
      include: portalInclude,
    });
  }

  if (!partner) {
    throw new ApiError(404, "Partner tracking portal not found");
  }

  response.json({ data: buildPartnerSummary(partner, false) });
}

export async function adminListPartners(_request: AuthenticatedRequest, response: Response) {
  const partners = await prisma.affiliatePartner.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      attributions: {
        orderBy: { createdAt: "desc" },
        include: {
          event: { select: { id: true, title: true, slug: true, endsAt: true, status: true, priceInPaise: true } },
          registration: {
            select: {
              bibNumber: true,
              distance: true,
              activityType: true,
              status: true,
              shippingName: true,
              shippingPhone: true,
              user: { select: { name: true, email: true, phone: true } },
              payment: { select: { status: true, amountInPaise: true, razorpayPaymentId: true } },
            },
          },
        },
      },
    },
  });

  response.json({ data: partners.map((p) => buildPartnerSummary(p, true)) });
}

export async function adminCreatePartner(request: AuthenticatedRequest, response: Response) {
  const payload = validateBody(createPartnerSchema, request);
  const code = normalizeAffiliateCode(payload.code || payload.instagramHandle || payload.name);
  if (code.length < 3) {
    throw new ApiError(400, "Partner tracking code must have at least 3 alphanumeric characters");
  }

  const existing = await prisma.affiliatePartner.findUnique({ where: { code } });
  if (existing) {
    throw new ApiError(409, `Partner with code "${code}" already exists`);
  }

  const handle = payload.instagramHandle.startsWith("@")
    ? payload.instagramHandle
    : `@${payload.instagramHandle}`;

  const created = await prisma.affiliatePartner.create({
    data: {
      name: payload.name,
      instagramHandle: handle,
      code,
      portalToken: generatePortalToken(code),
      email: payload.email || null,
      phone: payload.phone || null,
      commissionRateBps: Math.round(payload.commissionRatePct * 100),
      settlementMode: "POST_EVENT_ONE_TIME",
      excludedEventSlugs:
        payload.excludedEventSlugs && payload.excludedEventSlugs.length > 0
          ? payload.excludedEventSlugs
          : ["kinetic-run-virtual-challenge-2026"],
      active: true,
    },
    include: { attributions: true },
  });

  await writeAdminAudit(request, {
    action: "partner.create",
    entityType: "AffiliatePartner",
    entityId: created.id,
    summary: `Created partner ${created.name} (${created.instagramHandle}, code ${created.code}, ${payload.commissionRatePct}% post-event one-time settlement)`,
  }).catch(() => null);

  response.status(201).json({ data: buildPartnerSummary(created, true) });
}

export async function adminSettlePartnerEvent(request: AuthenticatedRequest, response: Response) {
  const partnerId = routeParam(request, "id").trim();
  const payload = validateBody(settlePartnerSchema, request);

  const partner = await prisma.affiliatePartner.findUnique({
    where: { id: partnerId },
    include: {
      attributions: {
        where: {
          ...(payload.eventId ? { eventId: payload.eventId } : {}),
          status: { in: ["PENDING", "CONFIRMED"] },
        },
        include: {
          event: { select: { id: true, title: true, endsAt: true, status: true } },
          registration: {
            select: {
              status: true,
              payment: { select: { status: true, amountInPaise: true } },
            },
          },
        },
      },
    },
  });

  if (!partner) {
    throw new ApiError(404, "Partner not found");
  }

  const now = new Date();
  const eligibleIds: string[] = [];
  let totalSettledPaise = 0;

  for (const a of partner.attributions) {
    const isPaid =
      a.registration?.payment?.status === "PAID" ||
      a.registration?.status === "CONFIRMED" ||
      a.registration?.status === "COMPLETED";
    if (!isPaid) continue;

    const eventEnded = Boolean(
      a.event?.status === "COMPLETED" || (a.event?.endsAt && new Date(a.event.endsAt) <= now),
    );
    if (!eventEnded && !payload.forceBeforeEventEnd) {
      throw new ApiError(
        400,
        `One-time settlement is locked until "${a.event?.title}" concludes (${a.event?.endsAt?.toISOString()}). Pass forceBeforeEventEnd to override.`,
      );
    }

    const paidPaise = a.registration?.payment?.amountInPaise ?? 0;
    const commPaise = a.commissionPaise > 0 ? a.commissionPaise : Math.round((paidPaise * a.commissionRateBps) / 10000);
    totalSettledPaise += commPaise;
    eligibleIds.push(a.id);
  }

  if (eligibleIds.length === 0) {
    throw new ApiError(400, "No unsettled paid commissions found for this selection.");
  }

  const settlementRef = payload.settlementRef || `SETTLE-${partner.code}-${Date.now()}`;
  const settledAt = new Date();

  await prisma.$transaction(async (tx) => {
    for (const attribId of eligibleIds) {
      const a = partner.attributions.find((x) => x.id === attribId)!;
      const paidPaise = a.registration?.payment?.amountInPaise ?? 0;
      const commPaise = a.commissionPaise > 0 ? a.commissionPaise : Math.round((paidPaise * a.commissionRateBps) / 10000);
      await tx.affiliateAttribution.update({
        where: { id: attribId },
        data: {
          status: "SETTLED",
          commissionPaise: commPaise,
          settledAt,
          settlementRef,
        },
      });
    }
  });

  await writeAdminAudit(request, {
    action: "partner.settle",
    entityType: "AffiliatePartner",
    entityId: partner.id,
    summary: `One-time settlement for ${partner.name} (${partner.code}): ${eligibleIds.length} paid registrations, ₹${(totalSettledPaise / 100).toFixed(2)} (${settlementRef})`,
  }).catch(() => null);

  response.json({
    data: {
      settledCount: eligibleIds.length,
      settledPaise: totalSettledPaise,
      settledRupees: Number((totalSettledPaise / 100).toFixed(2)),
      settlementRef,
      settledAt,
    },
  });
}

export async function adminExportPartnerCsv(request: AuthenticatedRequest, response: Response) {
  const partnerId = routeParam(request, "id").trim();
  const partner = await prisma.affiliatePartner.findUnique({
    where: { id: partnerId },
    include: {
      attributions: {
        orderBy: { createdAt: "desc" },
        include: {
          event: { select: { id: true, title: true, slug: true, endsAt: true, status: true, priceInPaise: true } },
          registration: {
            select: {
              bibNumber: true,
              distance: true,
              activityType: true,
              status: true,
              shippingName: true,
              shippingPhone: true,
              user: { select: { name: true, email: true, phone: true } },
              payment: { select: { status: true, amountInPaise: true, razorpayPaymentId: true } },
            },
          },
        },
      },
    },
  });

  if (!partner) {
    throw new ApiError(404, "Partner not found");
  }

  const summary = buildPartnerSummary(partner, true);
  const escCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const headers = [
    "Bib No",
    "Runner Name",
    "Email",
    "Phone",
    "Event",
    "Distance",
    "Payment Status",
    "Amount Paid (Rs)",
    "Razorpay Payment ID",
    "Commission %",
    "Commission (Rs)",
    "Attribution Status",
    "Settlement Ref",
    "Settled At",
    "Source",
    "Created At",
  ];
  const lines = [
    headers.join(","),
    ...summary.rows.map((r: any) =>
      [
        escCsv(r.bibNumber),
        escCsv(r.fullName),
        escCsv(r.email),
        escCsv(r.phone),
        escCsv(r.eventTitle),
        escCsv(r.distance),
        escCsv(r.paymentStatus),
        (r.amountPaidPaise / 100).toFixed(2),
        escCsv(r.razorpayPaymentId || ""),
        r.commissionRatePct,
        (r.commissionPaise / 100).toFixed(2),
        escCsv(r.attributionStatus),
        escCsv(r.settlementRef || ""),
        escCsv(r.settledAt ? new Date(r.settledAt).toISOString() : ""),
        escCsv(r.attributionSource),
        escCsv(new Date(r.createdAt).toISOString()),
      ].join(","),
    ),
  ];

  response.setHeader("Content-Type", "text/csv; charset=utf-8");
  response.setHeader(
    "Content-Disposition",
    `attachment; filename="partner_${partner.code}_commissions.csv"`,
  );
  response.send(lines.join("\n"));
}
