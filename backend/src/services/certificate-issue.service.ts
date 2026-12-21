import { prisma } from "../lib/prisma.js";
import { env, isKineticAssetsUnlocked } from "../config/env.js";

function isKineticEvent(event?: { slug?: string | null; title?: string | null } | null): boolean {
  const s = (event?.slug || "").toLowerCase();
  const t = (event?.title || "").toLowerCase();
  return s.includes("kinetic") || t.includes("kinetic");
}
import { ApiError } from "../utils/api-error.js";
import { logger } from "../utils/logger.js";
import {
  buildCertificatePublicUrl,
  createCertificateNumber,
  createCertificateQrPayload,
  toCertificateRenderData,
} from "./certificate.service.js";
import { sendCertificateEmail } from "./email.service.js";

const certificateInclude = {
  registration: {
    include: {
      user: true,
      event: true,
    },
  },
} as const;

export async function ensureCertificateForRegistration(registrationId: string) {
  const registration = await prisma.registration.findUnique({
    where: { id: registrationId },
    include: { certificate: true, event: true },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  if (registration.certificate) {
    return registration.certificate;
  }

  const certificateNumber = createCertificateNumber(registration.bibNumber);
  logger.info("[Certificate] Creating certificate record", { registrationId, certificateNumber });
  return prisma.certificate.create({
    data: {
      registrationId,
      certificateNumber,
      qrPayload: createCertificateQrPayload(certificateNumber),
      status: "QUEUED",
    },
  });
}

/** Marks certificate GENERATED and sets public verify URL as pdfUrl. Idempotent. */
export async function generateCertificate(certificateId: string) {
  const existing = await prisma.certificate.findUnique({
    where: { id: certificateId },
    include: certificateInclude,
  });

  if (!existing) {
    throw new ApiError(404, "Certificate not found");
  }

  const issuedAt = existing.issuedAt ?? new Date();
  const pdfUrl = buildCertificatePublicUrl(existing.certificateNumber);

  logger.info("[Certificate] Generated certificate URL", {
    certificateId,
    certificateNumber: existing.certificateNumber,
    pdfUrl,
  });

  return prisma.certificate.update({
    where: { id: certificateId },
    data: {
      status: existing.status === "SENT" ? "SENT" : "GENERATED",
      pdfUrl,
      issuedAt,
      qrPayload: createCertificateQrPayload(existing.certificateNumber),
    },
    include: certificateInclude,
  });
}

export async function emailCertificate(certificateId: string) {
  let certificate = await prisma.certificate.findUnique({
    where: { id: certificateId },
    include: certificateInclude,
  });

  if (!certificate) {
    throw new ApiError(404, "Certificate not found");
  }

  if (isKineticEvent(certificate.registration.event) && !isKineticAssetsUnlocked()) {
    throw new ApiError(
      403,
      "Kinetic Run certificates are locked until 21 December 2026 at 6:00 PM IST and require explicit admin permission.",
    );
  }

  if (certificate.status === "QUEUED" || !certificate.pdfUrl || !certificate.issuedAt) {
    certificate = await generateCertificate(certificateId);
  }

  const render = toCertificateRenderData({
    certificateNumber: certificate.certificateNumber,
    runnerName: certificate.registration.user.name,
    eventTitle: certificate.registration.event.title,
    distance: certificate.registration.distance,
    bibNumber: certificate.registration.bibNumber,
    finishTimeSeconds: certificate.registration.finishTimeSeconds,
    issuedAt: certificate.issuedAt,
  });

  const emailResult = await sendCertificateEmail({
    to: certificate.registration.user.email,
    data: render,
  });

  if (emailResult.sent) {
    certificate = await prisma.certificate.update({
      where: { id: certificateId },
      data: { status: "SENT", pdfUrl: render.verifyUrl, issuedAt: certificate.issuedAt ?? new Date() },
      include: certificateInclude,
    });

    await prisma.notification.create({
      data: {
        userId: certificate.registration.userId,
        channel: "email",
        title: "Certificate emailed",
        body: `Certificate ${certificate.certificateNumber} sent to ${certificate.registration.user.email}`,
      },
    });
  } else {
    await prisma.notification.create({
      data: {
        userId: certificate.registration.userId,
        channel: "email",
        title: "Certificate email failed",
        body: emailResult.error ?? "Could not send certificate email",
      },
    });
  }

  return { certificate, email: emailResult };
}

/** Create (if needed) → generate → optionally email after proof approval. */
export async function issueCertificateAfterApproval(registrationId: string) {
  const cert = await ensureCertificateForRegistration(registrationId);
  const generated = await generateCertificate(cert.id);

  if (isKineticEvent(generated.registration.event) && !isKineticAssetsUnlocked()) {
    logger.info("[Certificate] Kinetic Run certificate gated until 21 Dec 6 PM IST & admin permission", {
      registrationId,
    });
    return {
      certificate: generated,
      email: { sent: false as const, error: "Kinetic Run certificates locked until 21 Dec 6 PM IST & admin permission" },
    };
  }

  if (!env.certificateAutoSend) {
    logger.info("[Certificate] Auto-send disabled in environment", { registrationId });
    return { certificate: generated, email: { sent: false as const, error: "auto-send disabled" } };
  }

  return emailCertificate(cert.id);
}

export async function bulkGenerateQueuedCertificates(limit = 1000) {
  const queued = await prisma.certificate.findMany({
    where: { status: "QUEUED" },
    take: Math.min(Math.max(limit, 1), 2000),
    orderBy: { id: "asc" },
  });

  logger.info("[Certificate] Bulk generating queued certificates", { count: queued.length });

  const results = [];
  for (const item of queued) {
    results.push(await generateCertificate(item.id));
  }
  return results;
}

export async function bulkEmailGeneratedCertificates(limit = 1000) {
  const kineticFilter = isKineticAssetsUnlocked()
    ? {}
    : { registration: { event: { slug: { not: "kinetic-run-virtual-challenge-2026" } } } };
  const ready = await prisma.certificate.findMany({
    where: {
      status: { in: ["GENERATED", "QUEUED"] },
      ...kineticFilter,
    },
    take: Math.min(Math.max(limit, 1), 2000),
    orderBy: { id: "asc" },
  });

  logger.info("[Certificate] Bulk emailing certificates", { count: ready.length });

  const results = [];
  for (const item of ready) {
    results.push(await emailCertificate(item.id));
  }
  return results;
}

/** Resend certificates to ALL participants — including those already emailed (SENT). */
export async function bulkResendAllCertificates(limit = 2000) {
  const kineticFilter = isKineticAssetsUnlocked()
    ? {}
    : { registration: { event: { slug: { not: "kinetic-run-virtual-challenge-2026" } } } };
  const all = await prisma.certificate.findMany({
    where: {
      status: { in: ["SENT", "GENERATED", "QUEUED"] },
      ...kineticFilter,
    },
    take: Math.min(Math.max(limit, 1), 5000),
    orderBy: { id: "asc" },
  });

  logger.info("[Certificate] Bulk resending all certificates", { count: all.length });

  const results = [];
  for (const item of all) {
    results.push(await emailCertificate(item.id));
  }
  return results;
}

