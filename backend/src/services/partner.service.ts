import crypto from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { logger } from "../utils/logger.js";

export function normalizeAffiliateCode(raw?: string | null): string {
  if (!raw) return "";
  const cleaned = raw.trim().split(/[?&#/]/)[0] ?? "";
  return cleaned
    .trim()
    .toUpperCase()
    .replace(/^@/, "")
    .replace(/[^A-Z0-9]/g, "");
}

export function generatePortalToken(code: string): string {
  const slug = normalizeAffiliateCode(code).toLowerCase().slice(0, 16) || "partner";
  return `${slug}-${crypto.randomBytes(6).toString("hex")}`;
}

export function isEventEligibleForPartner(
  partner: { excludedEventSlugs?: string[] | null },
  eventSlug?: string | null,
): boolean {
  if (!eventSlug) return true;
  const slug = eventSlug.trim().toLowerCase();
  const excluded = (partner.excludedEventSlugs || []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (excluded.some((ex) => slug === ex || slug.includes(ex))) {
    return false;
  }
  return true;
}

export async function resolveActivePartnerByCode(rawCode?: string | null) {
  const normalized = normalizeAffiliateCode(rawCode);
  if (!normalized || normalized.length < 3) return null;

  const exact = await prisma.affiliatePartner.findFirst({
    where: { code: normalized, active: true },
  });
  if (exact) return exact;

  // Fallback: match ignoring punctuation in instagramHandle (e.g. "@uniform.cult" -> "UNIFORMCULT")
  const allActive = await prisma.affiliatePartner.findMany({ where: { active: true } });
  return (
    allActive.find(
      (p) =>
        normalizeAffiliateCode(p.code) === normalized ||
        normalizeAffiliateCode(p.instagramHandle) === normalized,
    ) ?? null
  );
}

export async function attachAffiliateAttribution(params: {
  registrationId: string;
  eventId: string;
  eventSlug?: string | null;
  affiliateCode?: string | null;
  attributionSource?: string | null;
  sourceUrl?: string | null;
  isAlreadyPaid?: boolean;
  paidAmountPaise?: number;
}) {
  try {
    const partner = await resolveActivePartnerByCode(params.affiliateCode);
    if (!partner) return null;

    let resolvedSlug = params.eventSlug || null;
    if (!resolvedSlug) {
      const ev = await prisma.event.findUnique({
        where: { id: params.eventId },
        select: { slug: true },
      });
      resolvedSlug = ev?.slug || null;
    }

    if (!isEventEligibleForPartner(partner, resolvedSlug)) {
      logger.info("[Partner] Skipping excluded event attribution", {
        partnerCode: partner.code,
        eventSlug: resolvedSlug,
        registrationId: params.registrationId,
      });
      return null;
    }

    const existing = await prisma.affiliateAttribution.findUnique({
      where: { registrationId: params.registrationId },
    });
    if (existing) return existing;

    const isPaid = Boolean(params.isAlreadyPaid);
    const basePaise = Math.max(0, params.paidAmountPaise ?? 0);
    const commissionPaise = isPaid ? Math.round((basePaise * partner.commissionRateBps) / 10000) : 0;

    return await prisma.affiliateAttribution.create({
      data: {
        partnerId: partner.id,
        registrationId: params.registrationId,
        eventId: params.eventId,
        code: partner.code,
        attributionSource: params.attributionSource?.slice(0, 120) || `Link (?ref=${partner.code})`,
        sourceUrl: params.sourceUrl?.slice(0, 300) || null,
        commissionRateBps: partner.commissionRateBps,
        commissionPaise,
        status: isPaid ? "CONFIRMED" : "PENDING",
      },
    });
  } catch (err) {
    logger.warn("[Partner] Failed to attach affiliate attribution", {
      registrationId: params.registrationId,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function confirmAffiliateAttributionForRegistration(
  registrationId: string,
  paidAmountPaise?: number,
) {
  try {
    const attrib = await prisma.affiliateAttribution.findUnique({
      where: { registrationId },
      include: {
        partner: { select: { excludedEventSlugs: true } },
        event: { select: { slug: true } },
        registration: { include: { payment: { select: { amountInPaise: true, status: true } } } },
      },
    });
    if (!attrib || attrib.status === "SETTLED" || attrib.status === "VOID") return attrib;

    if (!isEventEligibleForPartner(attrib.partner, attrib.event?.slug)) {
      return await prisma.affiliateAttribution.update({
        where: { id: attrib.id },
        data: { status: "VOID", commissionPaise: 0 },
      });
    }

    const amountPaise =
      paidAmountPaise && paidAmountPaise > 0
        ? paidAmountPaise
        : attrib.registration?.payment?.amountInPaise ?? 0;

    const commissionPaise = Math.round((Math.max(0, amountPaise) * attrib.commissionRateBps) / 10000);

    return await prisma.affiliateAttribution.update({
      where: { id: attrib.id },
      data: {
        status: "CONFIRMED",
        commissionPaise,
      },
    });
  } catch (err) {
    logger.warn("[Partner] Failed to confirm affiliate attribution", {
      registrationId,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export function maskRunnerName(name?: string | null): string {
  const parts = (name || "Runner").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Runner";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}
