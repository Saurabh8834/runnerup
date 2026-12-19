import type { Event, EventStatus } from "@prisma/client";
import { defaultEvents } from "../data/default-events.js";
import { prisma } from "../lib/prisma.js";

export type EventPhase = "upcoming" | "live" | "past";

export function getEventPhase(
  event: Pick<Event, "status" | "startsAt" | "endsAt">,
  now = new Date(),
): EventPhase {
  if (
    event.status === "COMPLETED" ||
    event.status === "CLOSED" ||
    event.status === "CANCELLED" ||
    event.endsAt.getTime() < now.getTime()
  ) {
    return "past";
  }

  if (event.startsAt.getTime() <= now.getTime() && event.endsAt.getTime() >= now.getTime()) {
    return "live";
  }

  return "upcoming";
}

export function isRegistrationOpen(
  event: Pick<Event, "status" | "startsAt" | "endsAt">,
  now = new Date(),
) {
  if (event.status !== "OPEN") {
    return false;
  }

  // Allow register until the event window ends
  return event.endsAt.getTime() >= now.getTime();
}

export function withEventMeta<T extends Pick<Event, "status" | "startsAt" | "endsAt">>(event: T) {
  const phase = getEventPhase(event);
  return {
    ...event,
    phase,
    registrationOpen: isRegistrationOpen(event),
  };
}

let eventsEnsured = false;

/** Ensure starter catalog events exist in the database. */
export async function ensureDefaultEvents() {
  if (eventsEnsured) return;
  for (const event of defaultEvents) {
    const existing = await prisma.event.findUnique({
      where: { slug: event.slug },
      select: {
        id: true,
        endsAt: true,
        proofClosesAt: true,
        highlight: true,
        status: true,
        priceInPaise: true,
        couponCode: true,
      },
    });
    if (!existing) {
      await prisma.event.create({
        data: {
          ...event,
          activityTypes: event.activityTypes ?? ["running", "cycling", "walking"],
          medalIncluded: event.medalIncluded ?? true,
          benefits: event.benefits ?? [],
        },
      });
    } else if (
      event.slug === "kinetic-run-virtual-challenge-2026" &&
      (existing.endsAt.getTime() !== event.endsAt.getTime() ||
        existing.proofClosesAt.getTime() !== event.proofClosesAt.getTime() ||
        existing.highlight !== event.highlight ||
        existing.status !== event.status)
    ) {
      await prisma.event.update({
        where: { id: existing.id },
        data: {
          endsAt: event.endsAt,
          proofClosesAt: event.proofClosesAt,
          highlight: event.highlight,
          status: event.status,
        },
      });
    } else if (
      event.slug === "farmers-day-virtual-challenge-2026" &&
      (existing.priceInPaise !== event.priceInPaise ||
        existing.couponCode !== (event.couponCode ?? null))
    ) {
      await prisma.event.update({
        where: { id: existing.id },
        data: {
          priceInPaise: event.priceInPaise,
          couponCode: event.couponCode ?? null,
        },
      });
    }
  }

  // Ensure FARMERS50 coupon exists in DB (₹50 off for Farmers Day Virtual Challenge 2026)
  await prisma.coupon.upsert({
    where: { code: "FARMERS50" },
    create: {
      code: "FARMERS50",
      discountPaise: 5000,
      active: true,
      maxRedemptions: null,
      expiresAt: null,
    },
    update: {
      discountPaise: 5000,
      active: true,
    },
  });

  eventsEnsured = true;
}

export function scopeWhere(scope?: string) {
  const now = new Date();
  const normalized = (scope ?? "all").toLowerCase();

  if (normalized === "upcoming" || normalized === "open") {
    return {
      status: "OPEN" as EventStatus,
      endsAt: { gte: now },
    };
  }

  if (normalized === "past" || normalized === "completed") {
    return {
      OR: [
        { status: { in: ["COMPLETED", "CLOSED", "CANCELLED"] as EventStatus[] } },
        { endsAt: { lt: now } },
      ],
    };
  }

  if (normalized === "live") {
    return {
      status: "OPEN" as EventStatus,
      startsAt: { lte: now },
      endsAt: { gte: now },
    };
  }

  // all public-ish events (hide pure drafts by default)
  return {
    status: { not: "DRAFT" as EventStatus },
  };
}
