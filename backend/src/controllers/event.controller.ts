import type { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import {
  ensureDefaultEvents,
  getEventPhase,
  scopeWhere,
  withEventMeta,
} from "../services/event.service.js";
import { ApiError } from "../utils/api-error.js";
import { memoryCache } from "../utils/cache.js";
import { routeParam } from "../utils/params.js";
import { validateBody } from "../utils/validate.js";
import { createEventSchema, updateEventSchema } from "../validators/event.validator.js";

const eventInclude = {
  _count: {
    select: {
      registrations: true,
    },
  },
} as const;

export async function listEvents(request: Request, response: Response) {
  const scope = typeof request.query.scope === "string" ? request.query.scope : "all";
  const group = request.query.group === "1" || request.query.group === "true";
  const cacheKey = `events:list:${scope}:${group}`;

  const cached = memoryCache.get<any>(cacheKey);
  if (cached) {
    response.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    return response.json(cached);
  }

  await ensureDefaultEvents();

  const events = await prisma.event.findMany({
    where: scopeWhere(scope),
    orderBy: [{ startsAt: "desc" }],
    include: eventInclude,
  });

  const enriched = events.map((event) => withEventMeta(event));
  const seenKeys = new Set<string>();
  const seenNames = new Set<string>();
  const dedupedEnriched = enriched.filter((event) => {
    const isAirForce =
      event.slug.includes("air-force") ||
      event.slug.includes("airforce") ||
      event.slug === "iaf-2026" ||
      (event.title && event.title.toLowerCase().includes("air force"));
    const key = isAirForce ? "canonical-iaf-event" : event.slug;
    const nameKey = event.title ? event.title.toLowerCase().trim().replace(/\s+/g, " ") : key;
    if (seenKeys.has(key) || seenNames.has(nameKey)) return false;
    seenKeys.add(key);
    seenNames.add(nameKey);
    return true;
  });

  response.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");

  if (group) {
    const upcoming = dedupedEnriched
      .filter((event) => (event.phase === "upcoming" || event.phase === "live") && event.status !== "CLOSED" && event.status !== "COMPLETED")
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    const past = dedupedEnriched
      .filter((event) => event.phase === "past" || event.status === "CLOSED" || event.status === "COMPLETED")
      .sort((a, b) => b.endsAt.getTime() - a.endsAt.getTime());

    const groupResult = {
      data: { upcoming, past },
      meta: {
        upcomingCount: upcoming.length,
        pastCount: past.length,
        total: dedupedEnriched.length,
      },
    };
    memoryCache.set(cacheKey, groupResult, 60);
    return response.json(groupResult);
  }

  // For open/upcoming lists, prioritize active OPEN events (Farmers Day first, then Kinetic Run)
  if (scope === "upcoming" || scope === "open" || scope === "live") {
    dedupedEnriched.sort((a, b) => {
      const aOpen = a.status === "OPEN" ? 1 : 0;
      const bOpen = b.status === "OPEN" ? 1 : 0;
      if (aOpen !== bOpen) return bOpen - aOpen;
      const aFarmer = a.slug.includes("farmer") ? 1 : 0;
      const bFarmer = b.slug.includes("farmer") ? 1 : 0;
      if (aFarmer !== bFarmer) return bFarmer - aFarmer;
      const aKinetic = a.slug.includes("kinetic") ? 1 : 0;
      const bKinetic = b.slug.includes("kinetic") ? 1 : 0;
      if (aKinetic !== bKinetic) return bKinetic - aKinetic;
      return a.startsAt.getTime() - b.startsAt.getTime();
    });
  }

  const listResult = {
    data: dedupedEnriched,
    meta: {
      scope,
      total: dedupedEnriched.length,
      upcomingCount: dedupedEnriched.filter((e) => e.phase === "upcoming" || e.phase === "live").length,
      pastCount: dedupedEnriched.filter((e) => e.phase === "past").length,
    },
  };
  memoryCache.set(cacheKey, listResult, 60);
  response.json(listResult);
}

export async function getEvent(request: Request, response: Response) {
  const key = routeParam(request, "slug");
  const cacheKey = `events:slug:${key}`;

  const cached = memoryCache.get<any>(cacheKey);
  if (cached) {
    response.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    return response.json(cached);
  }

  await ensureDefaultEvents();

  const event = await prisma.event.findFirst({
    where: {
      OR: [{ slug: key }, { id: key }],
    },
    include: eventInclude,
  });

  if (!event) {
    throw new ApiError(404, "Event not found");
  }

  const phase = getEventPhase(event);
  const verifiedResults = await prisma.registration.count({
    where: {
      eventId: event.id,
      proofStatus: "APPROVED",
    },
  });

  const eventResult = {
    data: {
      ...withEventMeta(event),
      stats: {
        registrations: event._count.registrations,
        verifiedResults,
        finishers: verifiedResults,
      },
    },
  };

  memoryCache.set(cacheKey, eventResult, 60);
  response.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
  response.json(eventResult);
}

export async function createEvent(request: Request, response: Response) {
  memoryCache.clearPrefix("events:");
  const payload = validateBody(createEventSchema, request);

  // Auto-generate slug from title if not provided
  const slug = payload.slug?.trim() ||
    payload.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

  // Default description
  const description = payload.description?.trim() ||
    `${payload.title} virtual running event.`;

  // Default proofClosesAt to endsAt if not provided
  const proofClosesAt = payload.proofClosesAt ?? payload.endsAt;

  const event = await prisma.event.create({
    data: {
      ...payload,
      slug,
      description,
      proofClosesAt,
      medalIncluded: payload.medalIncluded ?? true,
      status: payload.status ?? "OPEN",
    },
  });

  response.status(201).json({ data: withEventMeta(event) });
}

export async function updateEvent(request: Request, response: Response) {
  memoryCache.clearPrefix("events:");
  const payload = validateBody(updateEventSchema, request);

  // Auto-generate slug from title if slug is being cleared/not provided but title is changing
  const updateData: typeof payload = { ...payload };
  if (payload.title && !payload.slug) {
    updateData.slug = payload.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  }

  const event = await prisma.event.update({
    where: { id: routeParam(request, "id") },
    data: updateData,
  });

  response.json({ data: withEventMeta(event) });
}

export async function deleteEvent(request: Request, response: Response) {
  memoryCache.clearPrefix("events:");
  await prisma.event.delete({
    where: { id: routeParam(request, "id") },
  });

  response.status(204).send();
}
