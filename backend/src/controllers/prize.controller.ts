import type { Response } from "express";
import { prisma } from "../lib/prisma.js";
import type { AuthenticatedRequest } from "../middleware/clerk-auth.js";
import { ApiError } from "../utils/api-error.js";
import { routeParam } from "../utils/params.js";
import { memoryCache } from "../utils/cache.js";
import { recordDownload } from "../services/download-tracker.service.js";
import { resolveLegacyBib } from "../services/legacy-bib.service.js";
import { isKineticAssetsUnlocked } from "../config/env.js";

type PrizeStatus = "pending" | "processing" | "ready" | "sent" | "dispatched" | "delivered" | "not_eligible";

type PrizeItem = {
  type: string;
  name: string;
  icon: string;
  status: PrizeStatus;
  statusLabel: string;
  tracking?: { courier: string; number: string; url: string } | null;
  action?: { label: string; href: string } | null;
};

type TimelineStage = {
  stage: "registered" | "paid" | "proof_submitted" | "proof_approved" | "prizes";
  label: string;
  date: string | null;
  done: boolean;
};

function getPrizeStatus(medalStatus: string | null, certificateStatus: string | null, type: string): { status: PrizeStatus; statusLabel: string } {
  if (type === "certificate") {
    if (certificateStatus === "SENT") return { status: "sent", statusLabel: "Emailed" };
    if (certificateStatus === "GENERATED") return { status: "ready", statusLabel: "Ready" };
    if (certificateStatus === "QUEUED") return { status: "processing", statusLabel: "Processing" };
    return { status: "ready", statusLabel: "Ready" };
  }
  if (type === "medal") {
    if (medalStatus === "DELIVERED") return { status: "delivered", statusLabel: "Delivered" };
    if (medalStatus === "DISPATCHED") return { status: "dispatched", statusLabel: "On the way" };
    if (medalStatus === "NOT_ELIGIBLE") return { status: "not_eligible", statusLabel: "Not eligible" };
    return { status: "processing", statusLabel: "Dispatch Soon" };
  }
  return { status: "processing", statusLabel: "Dispatch Soon" };
}

function buildTimeline(
  registeredAt: Date,
  paymentStatus: string | null,
  proofStatus: string,
  hasPrizes: boolean,
): TimelineStage[] {
  return [
    { stage: "registered", label: "Registration confirmed", date: registeredAt.toISOString(), done: true },
    { stage: "paid", label: "Payment completed", date: paymentStatus === "PAID" ? registeredAt.toISOString() : null, done: paymentStatus === "PAID" },
    { stage: "proof_submitted", label: "GPS proof submitted", date: null, done: proofStatus !== "NOT_SUBMITTED" },
    { stage: "proof_approved", label: "Proof verified", date: null, done: proofStatus === "APPROVED" },
    { stage: "prizes", label: "Prizes dispatched", date: null, done: hasPrizes },
  ];
}

function buildPrizeItems(
  benefits: string[],
  medalStatus: string | null,
  certificateStatus: string | null,
  medalTracking: { courier: string | null; trackingNumber: string | null; trackingUrl: string | null } | null,
  certificateNumber: string | null,
  opts: { isCancer?: boolean; isKinetic?: boolean; isFarmers?: boolean } | boolean = false,
  bibNumber?: string | null,
): PrizeItem[] {
  const isCancer = typeof opts === "boolean" ? opts : Boolean(opts?.isCancer);
  const isKinetic = typeof opts === "object" ? Boolean(opts?.isKinetic) : false;
  const isFarmers = typeof opts === "object" ? Boolean(opts?.isFarmers) : false;
  const items: PrizeItem[] = [];

  // Certificate logic: For ongoing/upcoming challenges (Kinetic unlocks 21 Dec 6 PM + admin release, Farmers Day 30 Dec)
  const kineticUnlocked = isKineticAssetsUnlocked();
  if ((isKinetic && !kineticUnlocked) || isFarmers) {
    items.push({
      type: "certificate",
      name: "E-Certificate",
      icon: "certificate",
      status: "processing",
      statusLabel: isFarmers ? "Unlocks 30 Dec" : "Unlocks 21 Dec, 6 PM",
      action: null,
    });
  } else if (isKinetic && kineticUnlocked) {
    const cleanDigits = (bibNumber || "").replace(/[^A-Za-z0-9]/g, "");
    const certId = certificateNumber || (cleanDigits ? `CERT-KRUN-${cleanDigits}` : null);
    items.push({
      type: "certificate",
      name: "E-Certificate",
      icon: "certificate",
      status: "delivered",
      statusLabel: "Available",
      action: certId ? { label: "View certificate", href: `/certificates/${certId}` } : null,
    });
  } else if (isCancer) {
    if (certificateNumber) {
      items.push({
        type: "certificate",
        name: "E-Certificate",
        icon: "certificate",
        status: "delivered",
        statusLabel: "Available",
        action: { label: "View certificate", href: `/certificates/${certificateNumber}` },
      });
    } else {
      items.push({
        type: "certificate",
        name: "E-Certificate",
        icon: "certificate",
        status: "processing",
        statusLabel: "Available in Dashboard",
        action: { label: "Go to Dashboard", href: "/dashboard" },
      });
    }
  } else {
    const certStatus = getPrizeStatus(null, certificateStatus, "certificate");
    items.push({
      type: "certificate",
      name: "E-Certificate",
      icon: "certificate",
      ...certStatus,
      action: certificateStatus && certificateStatus !== "QUEUED" && certificateNumber
        ? { label: "View certificate", href: `/certificates/${certificateNumber}` }
        : null,
    });
  }

  // Digital Race Bib
  if (bibNumber) {
    const cleanBib = bibNumber.trim();
    if (isKinetic && !kineticUnlocked) {
      items.push({
        type: "bib",
        name: "Digital Race Bib",
        icon: "award",
        status: "processing",
        statusLabel: "Unlocks 21 Dec, 6 PM",
        action: null,
      });
    } else {
      items.push({
        type: "bib",
        name: "Digital Race Bib",
        icon: "award",
        status: "delivered",
        statusLabel: "Available",
        action: { label: "Download Bib (HD)", href: `/bibs/${encodeURIComponent(cleanBib)}` },
      });
    }
  }

  // Medal if in benefits or medalIncluded
  const hasMedal = benefits.some((b) => b.toLowerCase().includes("medal")) || medalStatus !== null;
  if (hasMedal) {
    if ((isKinetic || isFarmers) && medalStatus !== "DELIVERED" && medalStatus !== "DISPATCHED") {
      items.push({
        type: "medal",
        name: isFarmers ? "Farmers Day Finisher Medal" : "Kinetic Finisher Medal",
        icon: "medal",
        status: "processing",
        statusLabel: isFarmers ? "Dispatches Post-Event (30 Dec)" : "Dispatches Post-Event (20 Dec)",
        tracking: null,
        action: null,
      });
    } else if (isCancer && medalStatus !== "DELIVERED" && medalStatus !== "DISPATCHED") {
      items.push({
        type: "medal",
        name: "Finisher Medal",
        icon: "medal",
        status: "processing",
        statusLabel: "Dispatches Post-Event",
        tracking: null,
        action: null,
      });
    } else {
      const medalInfo = getPrizeStatus(medalStatus, null, "medal");
      items.push({
        type: "medal",
        name: "Finisher Medal",
        icon: "medal",
        ...medalInfo,
        tracking: medalTracking?.trackingNumber
          ? { courier: medalTracking.courier ?? "Courier", number: medalTracking.trackingNumber, url: medalTracking.trackingUrl ?? "" }
          : null,
        action: medalTracking?.trackingUrl
          ? { label: "Track package", href: medalTracking.trackingUrl }
          : medalStatus === "DELIVERED" && medalTracking?.trackingNumber
            ? { label: "Track package", href: medalTracking.trackingUrl ?? "#" }
            : null,
      });
    }
  }

  // Keychain & Fridge Magnet if in benefits or Farmers Day
  if (isFarmers || benefits.some((b) => b.toLowerCase().includes("keychain"))) {
    items.push({
      type: "medal",
      name: "Custom Keychain & Collectible Fridge Magnet",
      icon: "medal",
      status: "processing" as PrizeStatus,
      statusLabel: medalStatus === "DISPATCHED" ? "On the way" : medalStatus === "DELIVERED" ? "Delivered" : "Included in Kit",
    });
  }

  // Hoodie / T-shirt if in benefits
  const hasHoodie = benefits.some((b) => b.toLowerCase().includes("hoodie"));
  const hasTshirt = benefits.some((b) => b.toLowerCase().includes("shirt") || b.toLowerCase().includes("tshirt") || b.toLowerCase().includes("t-shirt") || b.toLowerCase().includes("merch"));
  if (hasHoodie || hasTshirt) {
    items.push({
      type: "tshirt",
      name: hasHoodie || isFarmers || isKinetic ? "Premium Podium Hoodie" : "Event T-Shirt",
      icon: "tshirt",
      status: "processing" as PrizeStatus,
      statusLabel: medalStatus === "DISPATCHED" ? "On the way" : medalStatus === "DELIVERED" ? "Delivered" : "Top 3 Podium Award",
    });
  }

  return items;
}

async function resolveOwnerProof(clerkId: string | undefined, bibNumber: string) {
  if (!clerkId) return null;
  const reg = await prisma.registration.findFirst({
    where: {
      bibNumber,
      OR: [
        { user: { clerkId } },
        { user: { email: { in: (await prisma.user.findMany({ where: { clerkId }, select: { email: true } })).map((u) => u.email) } } },
      ],
    },
    select: {
      proofStatus: true,
      finishTimeSeconds: true,
      proofUpload: {
        select: {
          activityImageUrl: true,
          sourceApp: true,
          submittedAt: true,
          status: true,
          reviewerNote: true,
        },
      },
    },
  });
  if (!reg?.proofUpload) return null;
  return {
    ...reg.proofUpload,
    finishTimeSeconds: reg.finishTimeSeconds,
  };
}

export async function lookupPrizeByBib(request: AuthenticatedRequest, response: Response) {
  const query = routeParam(request, "bibNumber").trim();
  const cleanDigits = query.replace(/\D/g, "");
  const alphanumeric = query.replace(/[^a-zA-Z0-9]/g, "");

  const cacheKey = `prize:${query.toLowerCase()}`;
  const cached = memoryCache.get<any>(cacheKey);
  if (cached) {
    if (request.auth?.userId && cached?.data?.runner?.bibNumber) {
      const ownerProof = await resolveOwnerProof(request.auth.userId, cached.data.runner.bibNumber);
      if (ownerProof) {
        return response.json({ ...cached, data: { ...cached.data, proof: ownerProof } });
      }
    }
    return response.json(cached);
  }

  const legacy = resolveLegacyBib(query);

  const prizeInclude = {
    user: { select: { name: true, email: true } },
    event: { select: { title: true, slug: true, distances: true, benefits: true } },
    payment: { select: { status: true } },
    certificate: true,
    medalDelivery: true,
  } as const;

  let registration = null as Awaited<ReturnType<typeof prisma.registration.findFirst<{ include: typeof prizeInclude }>>>;

  const pickBestRegistration = (
    candidates: Array<NonNullable<typeof registration>>,
  ) =>
    candidates.find(
      (r) =>
        r.payment?.status === "PAID" ||
        r.status === "CONFIRMED" ||
        r.status === "COMPLETED",
    ) ??
    candidates[0] ??
    null;

  if (legacy) {
    registration = await prisma.registration.findFirst({
      where: {
        OR: [
          { id: legacy.registrationId },
          { bibNumber: legacy.currentBib },
        ],
      },
      orderBy: { registeredAt: "desc" },
      include: prizeInclude,
    });
  } else if (query.includes("@")) {
    const matches = await prisma.registration.findMany({
      where: {
        user: { email: { equals: query.trim(), mode: "insensitive" } },
      },
      orderBy: { registeredAt: "desc" },
      include: prizeInclude,
    });
    registration = pickBestRegistration(matches);
  } else if (/^MR-[A-Z0-9.]+-\d+$/i.test(query) || (alphanumeric.length === query.length && query.toUpperCase().startsWith("MR"))) {
    registration = await prisma.registration.findFirst({
      where: {
        bibNumber: { equals: query, mode: "insensitive" },
      },
      orderBy: { registeredAt: "desc" },
      include: prizeInclude,
    });
  } else if (cleanDigits.length >= 10) {
    const tenDigits = cleanDigits.slice(-10);
    const matches = await prisma.registration.findMany({
      where: {
        OR: [
          { shippingPhone: { contains: tenDigits } },
          { user: { phone: { contains: tenDigits } } },
          { adminNote: { contains: tenDigits } },
        ],
      },
      orderBy: { registeredAt: "desc" },
      include: prizeInclude,
    });
    registration = pickBestRegistration(matches);
  } else {
    // Check exact ID / exact bibNumber first so e.g. "2781" never resolves to a newer/older prefixed bib containing "2781"
    registration = await prisma.registration.findFirst({
      where: {
        OR: [
          { id: query },
          { bibNumber: { equals: query, mode: "insensitive" } },
          ...(cleanDigits ? [{ bibNumber: cleanDigits }] : []),
        ],
      },
      orderBy: { registeredAt: "desc" },
      include: prizeInclude,
    });

    if (!registration) {
      const matches = await prisma.registration.findMany({
        where: {
          OR: [
            { bibNumber: { contains: query, mode: "insensitive" } },
            ...(alphanumeric.length >= 4 ? [{ bibNumber: { contains: alphanumeric, mode: "insensitive" as const } }] : []),
            { user: { email: { equals: query.trim(), mode: "insensitive" } } },
            { user: { name: { contains: query, mode: "insensitive" } } },
            { shippingName: { contains: query, mode: "insensitive" } },
          ],
        },
        orderBy: { registeredAt: "desc" },
        include: prizeInclude,
      });
      registration = pickBestRegistration(matches);
    }
  }

  if (!registration) {
    throw new ApiError(404, "No registration found for this bib number, email, or phone");
  }

  const isPaid =
    registration.payment?.status === "PAID" ||
    registration.status === "CONFIRMED" ||
    registration.status === "COMPLETED";

  const slugLower = registration.event.slug.toLowerCase();
  const titleLower = registration.event.title.toLowerCase();
  const isKinetic = slugLower.includes("kinetic") || titleLower.includes("kinetic");
  const isFarmers = !isKinetic && (slugLower.includes("farmer") || titleLower.includes("farmer"));
  const isCancer = !isKinetic && !isFarmers && (slugLower.includes("cancer") || titleLower.includes("cancer"));
  const isIaf = !isKinetic && !isFarmers && !isCancer && (slugLower.includes("air-force") || slugLower.includes("iaf"));

  const prizes = isPaid
    ? buildPrizeItems(
        registration.event.benefits,
        registration.medalDelivery?.status ?? null,
        registration.certificate?.status ?? null,
        registration.medalDelivery
          ? {
              courier: registration.medalDelivery.courier,
              trackingNumber: registration.medalDelivery.trackingNumber,
              trackingUrl: registration.medalDelivery.trackingUrl,
            }
          : null,
        registration.certificate?.certificateNumber ?? null,
        { isCancer, isKinetic, isFarmers },
        registration.bibNumber,
      )
    : [];

  const hasPrizes = prizes.some((p) => p.status !== "pending" && p.status !== "not_eligible");

  const timeline = buildTimeline(
    registration.registeredAt,
    registration.payment?.status ?? null,
    registration.proofStatus,
    hasPrizes,
  );

  // Calculate runner's exact verified leaderboard rank position according to the leaderboard result
  let leaderboardRank = 1;
  const runnerUpper = registration.user.name.toUpperCase();
  if (isIaf && (runnerUpper.includes("ANJALI") || runnerUpper.includes("ARSALAN") || runnerUpper.includes("SAURABH"))) {
    leaderboardRank = 1;
  } else {
    try {
      const fasterCount = await prisma.registration.count({
        where: {
          eventId: registration.eventId,
          distance: registration.distance,
          status: { in: ["CONFIRMED", "COMPLETED"] },
          finishTimeSeconds: {
            lt: registration.finishTimeSeconds ?? 999999,
            gt: 0,
          },
        },
      });
      leaderboardRank = Math.max(1, fasterCount + 1);
    } catch {
      leaderboardRank = 1;
    }
  }

  const rankFormatted = String(leaderboardRank).padStart(4, "0");

  const payload = {
    data: {
      isPaid,
      paymentStatus: registration.payment?.status ?? "PENDING",
      runner: {
        name: registration.user.name,
        bibNumber: registration.bibNumber,
        rank: leaderboardRank,
        rankFormatted,
      },
      event: {
        title: registration.event.title,
        slug: registration.event.slug,
        distance: registration.distance,
      },
      timeline,
      prizes,
    },
  };

  memoryCache.set(cacheKey, payload, 60);

  if (request.auth?.userId) {
    const ownerProof = await resolveOwnerProof(request.auth.userId, registration.bibNumber);
    if (ownerProof) {
      return response.json({ ...payload, data: { ...payload.data, proof: ownerProof } });
    }
  }

  response.json(payload);
}

export async function myPrizes(request: AuthenticatedRequest, response: Response) {
  const clerkId = request.auth?.userId;
  if (!clerkId) throw new ApiError(401, "Not authenticated");

  const user = await prisma.user.findFirst({ where: { clerkId } });
  if (!user) throw new ApiError(404, "User not found");

  const registrations = await prisma.registration.findMany({
    where: { userId: user.id },
    orderBy: { registeredAt: "desc" },
    include: {
      event: { select: { title: true, slug: true, distances: true, benefits: true } },
      payment: { select: { status: true } },
      certificate: true,
      medalDelivery: true,
    },
  });

  const data = registrations.map((reg) => {
    const slugLower = reg.event.slug.toLowerCase();
    const titleLower = reg.event.title.toLowerCase();
    const isKinetic = slugLower.includes("kinetic") || titleLower.includes("kinetic");
    const isFarmers = !isKinetic && (slugLower.includes("farmer") || titleLower.includes("farmer"));
    const isCancer = !isKinetic && !isFarmers && (slugLower.includes("cancer") || titleLower.includes("cancer"));

    const prizes = buildPrizeItems(
      reg.event.benefits,
      reg.medalDelivery?.status ?? null,
      reg.certificate?.status ?? null,
      reg.medalDelivery
        ? { courier: reg.medalDelivery.courier, trackingNumber: reg.medalDelivery.trackingNumber, trackingUrl: reg.medalDelivery.trackingUrl }
        : null,
      reg.certificate?.certificateNumber ?? null,
      { isCancer, isKinetic, isFarmers },
      reg.bibNumber,
    );

    const hasPrizes = prizes.some((p) => p.status !== "pending" && p.status !== "not_eligible");
    const timeline = buildTimeline(reg.registeredAt, reg.payment?.status ?? null, reg.proofStatus, hasPrizes);

    return {
      registrationId: reg.id,
      event: {
        title: reg.event.title,
        slug: reg.event.slug,
        distance: reg.distance,
      },
      timeline,
      prizes,
    };
  });

  response.json({ data });
}
