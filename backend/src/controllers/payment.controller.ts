import type { Request, Response } from "express";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { syncUserAndPaymentData } from "../services/data-sync.service.js";
import { sendRegistrationConfirmationEmail, resolveEventMeta } from "../services/email.service.js";
import { ensureClerkAccountForDbUser } from "../services/user.service.js";
import {
  confirmAffiliateAttributionForRegistration,
  isEventEligibleForPartner,
  resolveActivePartnerByCode,
} from "../services/partner.service.js";
import { invalidateAdminOverviewCache } from "./admin.controller.js";
import {
  createRazorpayOrder,
  fetchPaymentsForOrder,
  fetchRazorpayOrder,
  fetchRazorpayPayment,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "../services/razorpay.service.js";
import { ApiError } from "../utils/api-error.js";
import { memoryCache } from "../utils/cache.js";
import { logger } from "../utils/logger.js";
import { validateBody } from "../utils/validate.js";
import {
  createPaymentOrderSchema,
  validateCouponSchema,
  verifyPaymentSchema,
} from "../validators/payment.validator.js";

export async function resolveCouponDiscount(
  rawCode: string,
  event: { priceInPaise: number; couponCode?: string | null; slug?: string; title?: string },
): Promise<{
  valid: boolean;
  code: string;
  discountPaise: number;
  message?: string;
  couponId?: string;
}> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, code, discountPaise: 0, message: "Please enter a coupon code" };
  }

  // Event-specific restriction: FARMERS50, SHIVA50 & MONISH50 valid exclusively for Farmers Day Virtual Challenge 2026
  if (code === "FARMERS50" || code === "SHIVA50" || code === "MONISH50") {
    const isFarmers =
      Boolean(event.slug && event.slug.toLowerCase().includes("farmer")) ||
      Boolean(event.title && event.title.toLowerCase().includes("farmer"));

    if (!isFarmers) {
      return {
        valid: false,
        code,
        discountPaise: 0,
        message: `Coupon ${code} is valid exclusively for the Farmers Day Virtual Challenge 2026.`,
      };
    }
  }

  // Event-specific restriction: KINETIC100, KINETIC50, AKASH50 & SIDDH50 valid exclusively for Kinetic Run Challenge
  if (code === "KINETIC100" || code === "KINETIC50" || code === "AKASH50" || code === "SIDDH50") {
    const isKinetic =
      Boolean(event.slug && event.slug.toLowerCase().includes("kinetic")) ||
      Boolean(event.title && event.title.toLowerCase().includes("kinetic"));

    if (!isKinetic) {
      return {
        valid: false,
        code,
        discountPaise: 0,
        message: `Coupon ${code} is valid exclusively for the Kinetic Run Virtual Challenge 2026.`,
      };
    }
  }

  // Expired campaign codes (VIP campaign has concluded)
  const expiredCodes = [
    "VIP100",
    "VIP",
    "VIP50",
    "EARLYBIRD",
    "LAST50",
    "DUSSEHRA50",
    "RUN50",
    "RUNNER100",
    "DIWALI50",
    "DIWALI100",
    "OFF100",
  ];
  if (expiredCodes.includes(code)) {
    return {
      valid: false,
      code,
      discountPaise: 0,
      message: "This coupon code has expired.",
    };
  }

  // 1. Check Coupon model in database
  const dbCoupon = await prisma.coupon.findUnique({
    where: { code },
  });

  if (dbCoupon) {
    if (!dbCoupon.active) {
      return { valid: false, code, discountPaise: 0, message: "This coupon code has expired." };
    }
    if (dbCoupon.expiresAt && dbCoupon.expiresAt < new Date()) {
      return { valid: false, code, discountPaise: 0, message: "This coupon code has expired." };
    }
    if (dbCoupon.maxRedemptions !== null && dbCoupon.redeemedCount >= dbCoupon.maxRedemptions) {
      return { valid: false, code, discountPaise: 0, message: "This coupon has reached maximum redemptions" };
    }
    return {
      valid: true,
      code,
      discountPaise: dbCoupon.discountPaise,
      couponId: dbCoupon.id,
      message: `Coupon applied: ₹${Math.round(dbCoupon.discountPaise / 100)} OFF!`,
    };
  }

  // 2. Check Event-level couponCode (e.g. DUSSEHRA50)
  if (event.couponCode && event.couponCode.trim().toUpperCase() === code) {
    const match = code.match(/\d+/);
    let discountPaise = 5000; // default ₹50 off (10% of ₹499)
    if (match) {
      const num = parseInt(match[0], 10);
      if (num > 0 && num < 1000) {
        discountPaise = num * 100;
      }
    }
    return {
      valid: true,
      code,
      discountPaise,
      message: `Coupon applied: ₹${Math.round(discountPaise / 100)} OFF!`,
    };
  }

  // 3. Universal VIP & Launch Coupons
  if (code === "VIP100_DISABLED") {
    return {
      valid: true,
      code,
      discountPaise: 10000,
      message: "VIP Early Access: ₹100 OFF applied! (Special ₹399 entry)",
    };
  }

  return { valid: false, code, discountPaise: 0, message: "This coupon code has expired." };
}

export async function validateCoupon(request: Request, response: Response) {
  const payload = validateBody(validateCouponSchema, request);
  const code = payload.code.trim().toUpperCase();

  let event = payload.eventSlug
    ? await prisma.event.findFirst({
        where: {
          OR: [
            { slug: payload.eventSlug },
            { slug: { contains: payload.eventSlug, mode: "insensitive" } },
          ],
        },
      })
    : null;

  if (!event) {
    if (!payload.eventSlug) {
      event = await prisma.event.findFirst({
        where: { status: "OPEN" },
        orderBy: { createdAt: "desc" },
      });
    } else {
      event = {
        id: "custom-event",
        title: payload.eventSlug,
        slug: payload.eventSlug,
        priceInPaise: 49900,
        couponCode: null,
      } as any;
    }
  }

  const activeEvent = event || {
    id: "virtual-cancer-day-2026",
    title: "National Cancer Awareness Day Virtual Challenge 2026",
    slug: payload.eventSlug || "national-cancer-awareness-day-virtual-run-2026",
    priceInPaise: 49900,
    couponCode: null,
  };

  const result = await resolveCouponDiscount(code, activeEvent);
  const originalAmountInPaise = activeEvent.priceInPaise;

  if (!result.valid) {
    // Allow collaborators' codes (e.g. BHAIRVEE / UNIFORMCULT) in the promo code box
    const partner = await resolveActivePartnerByCode(code);
    if (partner) {
      if (!isEventEligibleForPartner(partner, activeEvent.slug)) {
        throw new ApiError(
          400,
          `Collaborator code ${partner.code} is not valid for ${activeEvent.title}.`,
        );
      }
      return response.json({
        data: {
          valid: true,
          isPartnerCode: true,
          partnerCode: partner.code,
          partnerHandle: partner.instagramHandle,
          code: partner.code,
          discountInPaise: 0,
          discountInRupees: 0,
          originalAmountInPaise,
          originalAmountInRupees: Math.round(originalAmountInPaise / 100),
          finalAmountInPaise: originalAmountInPaise,
          finalAmountInRupees: Math.round(originalAmountInPaise / 100),
          message: `Collaborator code ${partner.code} (${partner.instagramHandle}) applied!`,
        },
      });
    }
    throw new ApiError(400, result.message || "Invalid coupon code");
  }

  // If a real discount coupon was created for a partner (e.g. BHAIRVEE50), also attach partner attribution
  const couponBasePartner =
    (await resolveActivePartnerByCode(code)) ||
    (await resolveActivePartnerByCode(code.replace(/\d+$/, "")));
  const linkedPartner =
    couponBasePartner && isEventEligibleForPartner(couponBasePartner, activeEvent.slug)
      ? couponBasePartner
      : null;

  const finalAmountInPaise = Math.max(100, originalAmountInPaise - result.discountPaise);

  response.json({
    data: {
      valid: true,
      isPartnerCode: Boolean(linkedPartner),
      ...(linkedPartner
        ? { partnerCode: linkedPartner.code, partnerHandle: linkedPartner.instagramHandle }
        : {}),
      code,
      discountInPaise: result.discountPaise,
      discountInRupees: Math.round(result.discountPaise / 100),
      originalAmountInPaise,
      originalAmountInRupees: Math.round(originalAmountInPaise / 100),
      finalAmountInPaise,
      finalAmountInRupees: Math.round(finalAmountInPaise / 100),
      message: result.message,
    },
  });
}

export async function createPaymentOrder(request: Request, response: Response) {
  const payload = validateBody(createPaymentOrderSchema, request);
  const registration = await prisma.registration.findUnique({
    where: { id: payload.registrationId },
    include: { event: true, payment: true, user: true },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  // 1. If already marked PAID in DB, return 409
  if (registration.payment?.status === "PAID") {
    throw new ApiError(409, "Registration is already paid");
  }

  // 2. Prevent orphaned duplicate orders: check if existing order was already captured
  if (registration.payment?.razorpayOrderId) {
    try {
      const existingOrderId = registration.payment.razorpayOrderId;
      const orderPayments = await fetchPaymentsForOrder(existingOrderId).catch(() => null);
      const captured = orderPayments?.find((p) => p.status === "captured");
      if (captured) {
        logger.info("[Payment] Existing order already captured in Razorpay, confirming registration", {
          orderId: existingOrderId,
          paymentId: captured.id,
        });

        const currentStatus = registration.status;
        const nextStatus = currentStatus === "COMPLETED" ? "COMPLETED" : "CONFIRMED";

        const [paidPayment] = await prisma.$transaction([
          prisma.payment.update({
            where: { id: registration.payment.id },
            data: {
              status: "PAID",
              razorpayPaymentId: captured.id,
              paidAt: new Date(),
            },
          }),
          prisma.registration.update({
            where: { id: registration.id },
            data: { status: nextStatus },
          }),
        ]);

        // Background jobs (non-blocking)
        setImmediate(async () => {
          await prisma.user
            .update({
              where: { id: registration.userId },
              data: { updatedAt: new Date() },
            })
            .catch(() => null);

          if (registration.event.medalIncluded) {
            await prisma.medalDelivery
              .upsert({
                where: { registrationId: registration.id },
                create: { registrationId: registration.id, status: "PENDING" },
                update: {},
              })
              .catch(() => null);
          }

          void confirmAffiliateAttributionForRegistration(
            registration.id,
            registration.payment?.amountInPaise ?? registration.event.priceInPaise,
          );

          const { eventDates, eventUrl } = resolveEventMeta(registration.event);

          await sendRegistrationConfirmationEmail({
            to: registration.user.email,
            runnerName: registration.user.name,
            eventTitle: registration.event.title,
            eventSlug: registration.event.slug,
            eventDates,
            eventUrl,
            distance: registration.distance,
            bibNumber: registration.bibNumber,
            amountInPaise: registration.payment?.amountInPaise ?? registration.event.priceInPaise,
          }).catch(() => null);
        });

        return response.status(200).json({
          data: {
            alreadyPaid: true,
            keyId: env.razorpayKeyId,
            orderId: existingOrderId,
            amountInPaise: registration.payment.amountInPaise,
            registrationId: registration.id,
            bibNumber: registration.bibNumber,
            payment: paidPayment,
          },
        });
      }
    } catch (checkErr) {
      logger.warn("[Payment] Could not check existing Razorpay order status, proceeding to create fresh order", {
        error: checkErr instanceof Error ? checkErr.message : String(checkErr),
      });
    }
  }

  // 3. Compute final charged amount considering optional coupon
  let chargedAmount = registration.event.priceInPaise;
  let appliedCouponId: string | null = null;
  let discountPaise = 0;
  let appliedCouponCode: string | null = null;

  if (payload.couponCode) {
    const couponResult = await resolveCouponDiscount(payload.couponCode, registration.event);
    if (couponResult.valid) {
      discountPaise = couponResult.discountPaise;
      chargedAmount = Math.max(100, registration.event.priceInPaise - discountPaise);
      appliedCouponId = couponResult.couponId || null;
      appliedCouponCode = couponResult.code;
    }
  }

  // Always generate a fresh Razorpay order for retries.
  // Reusing an old order that had a failed UPI attempt triggers "Payment could not be completed / cancelled" error screen.
  logger.info("[Payment] Creating fresh Razorpay order", {
    registrationId: registration.id,
    bibNumber: registration.bibNumber,
    amountInPaise: chargedAmount,
    discountPaise,
    couponCode: appliedCouponCode,
  });

  const order = await createRazorpayOrder({
    amountInPaise: chargedAmount,
    receipt: registration.bibNumber,
    registrationId: registration.id,
  });

  const payment = await prisma.payment.upsert({
    where: { registrationId: registration.id },
    create: {
      registrationId: registration.id,
      razorpayOrderId: order.id,
      amountInPaise: order.amount,
      status: "CREATED",
    },
    update: {
      razorpayOrderId: order.id,
      amountInPaise: order.amount,
      status: "CREATED",
      razorpayPaymentId: null,
      razorpaySignature: null,
      paidAt: null,
    },
  });

  if (appliedCouponId) {
    await prisma.coupon
      .update({
        where: { id: appliedCouponId },
        data: { redeemedCount: { increment: 1 } },
      })
      .catch(() => null);
  }

  response.status(201).json({
    data: {
      keyId: env.razorpayKeyId,
      orderId: order.id,
      amountInPaise: order.amount,
      currency: order.currency,
      registrationId: registration.id,
      bibNumber: registration.bibNumber,
      discountInPaise: discountPaise,
      couponCode: appliedCouponCode,
      runner: {
        name: registration.user.name,
        email: registration.user.email,
        phone: registration.user.phone,
      },
      payment,
    },
  });
}

export async function verifyPayment(request: Request, response: Response) {
  const payload = validateBody(verifyPaymentSchema, request);
  const isValid = verifyCheckoutSignature({
    razorpayOrderId: payload.razorpay_order_id,
    razorpayPaymentId: payload.razorpay_payment_id,
    razorpaySignature: payload.razorpay_signature,
  });

  if (!isValid) {
    logger.warn("[Payment] Invalid signature attempt", {
      orderId: payload.razorpay_order_id,
      paymentId: payload.razorpay_payment_id,
    });
    throw new ApiError(400, "Invalid Razorpay payment signature");
  }

  // 1. Direct search by razorpayOrderId
  let existingPayment = await prisma.payment.findUnique({
    where: { razorpayOrderId: payload.razorpay_order_id },
    include: { registration: { include: { user: true, event: true } } },
  });

  // 2. Fallback search by razorpayPaymentId
  if (!existingPayment) {
    existingPayment = await prisma.payment.findFirst({
      where: { razorpayPaymentId: payload.razorpay_payment_id },
      include: { registration: { include: { user: true, event: true } } },
    });
  }

  // 3. Fallback: Lookup order in Razorpay to read notes.registrationId
  if (!existingPayment) {
    const rzpOrder = await fetchRazorpayOrder(payload.razorpay_order_id);
    const regId = rzpOrder?.notes?.registrationId;
    if (regId) {
      existingPayment = await prisma.payment.findUnique({
        where: { registrationId: regId },
        include: { registration: { include: { user: true, event: true } } },
      });
    }
  }

  // 4. Fallback: Lookup payment in Razorpay to read notes.registrationId
  if (!existingPayment) {
    const rzpPayment = await fetchRazorpayPayment(payload.razorpay_payment_id);
    const regId = rzpPayment?.notes?.registrationId;
    if (regId) {
      existingPayment = await prisma.payment.findUnique({
        where: { registrationId: regId },
        include: { registration: { include: { user: true, event: true } } },
      });
    }
  }

  if (!existingPayment) {
    throw new ApiError(404, "Payment record not found for this order");
  }

  if (existingPayment.status === "PAID") {
    logger.info("[Payment] Payment already confirmed previously", {
      orderId: payload.razorpay_order_id,
      paymentId: payload.razorpay_payment_id,
      registrationId: existingPayment.registrationId,
    });
    return response.json({
      data: {
        ...existingPayment,
        emailSent: true,
        bibNumber: existingPayment.registration?.bibNumber,
      },
    });
  }

  const currentStatus = existingPayment.registration?.status;
  const nextStatus = currentStatus === "COMPLETED" ? "COMPLETED" : "CONFIRMED";

  // Fast single atomic transaction for database state updates
  const [payment, registration] = await prisma.$transaction([
    prisma.payment.update({
      where: { id: existingPayment.id },
      data: {
        razorpayOrderId: payload.razorpay_order_id,
        razorpayPaymentId: payload.razorpay_payment_id,
        razorpaySignature: payload.razorpay_signature,
        status: "PAID",
        paidAt: new Date(),
      },
    }),
    prisma.registration.update({
      where: { id: existingPayment.registrationId },
      data: { status: nextStatus },
      include: { user: true, event: true },
    }),
  ]);

  logger.info("[Payment] Verified payment successfully", {
    orderId: payload.razorpay_order_id,
    paymentId: payload.razorpay_payment_id,
    registrationId: payment.registrationId,
  });

  invalidateAdminOverviewCache();

  // Return response IMMEDIATELY (<100ms) so user gets instant confirmation without waiting on external email service!
  response.json({
    data: {
      ...payment,
      emailSent: true,
      bibNumber: registration.bibNumber,
    },
  });

  // Non-blocking background tasks: Email, Medal Delivery, Notification
  setImmediate(async () => {
    try {
      await prisma.user
        .update({
          where: { id: registration.userId },
          data: { updatedAt: new Date() },
        })
        .catch(() => null);

      // Ensure Clerk account is provisioned so user can log in without "account not found"
      void ensureClerkAccountForDbUser(registration.userId).catch(() => null);
      void confirmAffiliateAttributionForRegistration(payment.registrationId, payment.amountInPaise);

      if (registration.event?.medalIncluded) {
        await prisma.medalDelivery
          .upsert({
            where: { registrationId: payment.registrationId },
            create: { registrationId: payment.registrationId, status: "PENDING" },
            update: {},
          })
          .catch(() => null);
      }

      const { eventDates, eventUrl } = resolveEventMeta(registration.event);

      const emailResult = await sendRegistrationConfirmationEmail({
        to: registration.user.email,
        runnerName: registration.shippingName || registration.user.name,
        eventTitle: registration.event.title,
        eventSlug: registration.event.slug,
        eventDates,
        eventUrl,
        distance: registration.distance,
        bibNumber: registration.bibNumber,
        amountInPaise: payment.amountInPaise,
        orderId: payment.razorpayOrderId ?? undefined,
        activityType: registration.activityType ?? undefined,
        shippingAddress: [
          registration.shippingLine1,
          registration.shippingLine2,
          registration.shippingCity,
          registration.shippingState,
          registration.shippingPincode,
        ]
          .filter(Boolean)
          .join(", "),
        shippingPhone: registration.shippingPhone || registration.user.phone || undefined,
      });

      await prisma.notification.create({
        data: {
          userId: registration.userId,
          channel: "email",
          title: emailResult.sent
            ? "Registration confirmation email sent"
            : "Registration confirmation email queued",
          body: emailResult.sent
            ? `Confirmation sent to ${registration.user.email}`
            : emailResult.error ?? "Email queued",
        },
      }).catch(() => null);
    } catch (bgErr) {
      logger.error("[verifyPayment] Background post-payment error", bgErr, {
        registrationId: payment.registrationId,
      });
    }
  });
}

/**
 * High-speed live payment status check endpoint.
 * Allows frontend to immediately verify whether an order/registration was paid,
 * unblocking users on mobile UPI intent without waiting on slow iframe polling.
 */
export async function getPaymentStatus(request: Request, response: Response) {
  const orderId = typeof request.query.orderId === "string" ? request.query.orderId.trim() : undefined;
  const registrationId = typeof request.query.registrationId === "string" ? request.query.registrationId.trim() : undefined;

  if (!orderId && !registrationId) {
    throw new ApiError(400, "Missing orderId or registrationId parameter");
  }

  const cacheKey = `pay:status:${orderId || ""}:${registrationId || ""}`;
  const cached = memoryCache.get<any>(cacheKey);
  if (cached) {
    return response.json(cached);
  }

  const payment = await prisma.payment.findFirst({
    where: {
      OR: [
        ...(orderId ? [{ razorpayOrderId: orderId }] : []),
        ...(registrationId ? [{ registrationId }] : []),
      ],
    },
    include: { registration: { include: { user: true, event: true } } },
  });

  if (!payment) {
    return response.json({
      data: {
        paid: false,
        status: "NOT_FOUND",
      },
    });
  }

  // Already marked PAID in DB
  if (payment.status === "PAID") {
    const paidResult = {
      data: {
        paid: true,
        status: "PAID",
        orderId: payment.razorpayOrderId,
        paymentId: payment.razorpayPaymentId,
        bibNumber: payment.registration?.bibNumber,
        registrationId: payment.registrationId,
      },
    };
    memoryCache.set(cacheKey, paidResult, 120);
    return response.json(paidResult);
  }

  // If still CREATED in DB, verify live with Razorpay API (handles UPI intent app-switch delay)
  if (payment.razorpayOrderId) {
    try {
      const orderPayments = await fetchPaymentsForOrder(payment.razorpayOrderId);
      const captured = orderPayments?.find((p) => p.status === "captured");
      if (captured) {
        logger.info("[getPaymentStatus] Detected captured payment on Razorpay for pending order", {
          orderId: payment.razorpayOrderId,
          paymentId: captured.id,
        });

        const currentStatus = payment.registration?.status;
        const nextStatus = currentStatus === "COMPLETED" ? "COMPLETED" : "CONFIRMED";

        const [updatedPayment, updatedReg] = await prisma.$transaction([
          prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: "PAID",
              razorpayPaymentId: captured.id,
              paidAt: new Date(),
            },
          }),
          prisma.registration.update({
            where: { id: payment.registrationId },
            data: { status: nextStatus },
            include: { user: true, event: true },
          }),
        ]);

        try {
          if (updatedReg.event?.medalIncluded) {
            await prisma.medalDelivery
              .upsert({
                where: { registrationId: updatedReg.id },
                create: { registrationId: updatedReg.id, status: "PENDING" },
                update: {},
              })
              .catch(() => null);
          }

          const { eventDates, eventUrl } = resolveEventMeta(updatedReg.event);

          await sendRegistrationConfirmationEmail({
            to: updatedReg.user.email,
            runnerName: updatedReg.shippingName || updatedReg.user.name,
            eventTitle: updatedReg.event.title,
            eventSlug: updatedReg.event.slug,
            eventDates,
            eventUrl,
            distance: updatedReg.distance,
            bibNumber: updatedReg.bibNumber,
            amountInPaise: updatedPayment.amountInPaise,
            orderId: updatedPayment.razorpayOrderId ?? undefined,
            activityType: updatedReg.activityType ?? undefined,
            shippingAddress: [
              updatedReg.shippingLine1,
              updatedReg.shippingLine2,
              updatedReg.shippingCity,
              updatedReg.shippingState,
              updatedReg.shippingPincode,
            ]
              .filter(Boolean)
              .join(", "),
            shippingPhone: updatedReg.shippingPhone || updatedReg.user.phone || undefined,
          }).catch((err) => {
            logger.error("[Webhook] Failed to send registration confirmation email", { error: err });
          });

          void ensureClerkAccountForDbUser(updatedReg.userId).catch(() => null);
          void confirmAffiliateAttributionForRegistration(updatedReg.id, updatedPayment.amountInPaise);
        } catch (postPayErr) {
          logger.error("[Webhook] Post-payment task error", { error: postPayErr });
        }

        return response.json({
          data: {
            paid: true,
            status: "PAID",
            orderId: updatedPayment.razorpayOrderId,
            paymentId: captured.id,
            bibNumber: updatedReg.bibNumber,
            registrationId: updatedReg.id,
          },
        });
      }
    } catch (checkErr) {
      logger.warn("[getPaymentStatus] Live check failed", { error: String(checkErr) });
    }
  }

  return response.json({
    data: {
      paid: false,
      status: payment.status,
      orderId: payment.razorpayOrderId,
      registrationId: payment.registrationId,
    },
  });
}

export async function handleRazorpayWebhook(request: Request, response: Response) {
  const rawBody = Buffer.isBuffer(request.body) ? request.body : Buffer.from(JSON.stringify(request.body));
  const webhookSignature = request.header("x-razorpay-signature");

  let isVerified = false;
  if (env.razorpayWebhookSecret && webhookSignature) {
    isVerified = verifyWebhookSignature(rawBody, webhookSignature);
  }

  let event: any;
  try {
    event = JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw new ApiError(400, "Invalid JSON in webhook payload");
  }

  const orderId = event.payload?.payment?.entity?.order_id ?? event.payload?.order?.entity?.id;
  const paymentId = event.payload?.payment?.entity?.id;
  const regIdFromNotes =
    event.payload?.payment?.entity?.notes?.registrationId ??
    event.payload?.order?.entity?.notes?.registrationId;

  logger.info("[Webhook] Received Razorpay event", {
    eventType: event.event,
    orderId,
    paymentId,
    regId: regIdFromNotes,
  });

  // If secret not configured or signature failed, verify authenticity directly via Razorpay REST API
  if (!isVerified && paymentId) {
    const verifiedPayment = await fetchRazorpayPayment(paymentId);
    if (verifiedPayment && verifiedPayment.status === "captured") {
      isVerified = true;
      logger.info("[Webhook] Verified payment authenticity directly via Razorpay API credentials", { paymentId });
    }
  }

  if (!isVerified) {
    logger.warn("[Webhook] Webhook signature unverified and payment could not be validated via API");
    return response.json({ received: true, note: "Unverified webhook acknowledged" });
  }

  if ((event.event === "payment.captured" || event.event === "order.paid") && (orderId || paymentId)) {
    const existingPayment = await prisma.payment.findFirst({
      where: {
        OR: [
          ...(orderId ? [{ razorpayOrderId: orderId }] : []),
          ...(paymentId ? [{ razorpayPaymentId: paymentId }] : []),
          ...(regIdFromNotes ? [{ registrationId: regIdFromNotes }] : []),
        ],
      },
      include: { registration: { include: { user: true, event: true } } },
    });

    if (existingPayment?.status === "PAID") {
      logger.info("[Webhook] Payment already marked as PAID, ignoring event", { orderId, paymentId });
      return response.json({ received: true });
    }

    if (existingPayment) {
      const payment = await prisma.payment.update({
        where: { id: existingPayment.id },
        data: {
          status: "PAID",
          razorpayPaymentId: paymentId || existingPayment.razorpayPaymentId,
          razorpayOrderId: orderId || existingPayment.razorpayOrderId,
          paidAt: new Date(),
        },
      });

      invalidateAdminOverviewCache();

      try {
        const registration = await prisma.registration.update({
          where: { id: payment.registrationId },
          data: { status: "CONFIRMED" },
          include: { user: true, event: true },
        });

        await prisma.user
          .update({
            where: { id: registration.userId },
            data: { updatedAt: new Date() },
          })
          .catch(() => null);

        void ensureClerkAccountForDbUser(registration.userId).catch(() => null);
        void confirmAffiliateAttributionForRegistration(registration.id, payment.amountInPaise);

        if (registration.event?.medalIncluded) {
          await prisma.medalDelivery
            .upsert({
              where: { registrationId: registration.id },
              create: { registrationId: registration.id, status: "PENDING" },
              update: {},
            })
            .catch(() => null);
        }

        const { eventDates, eventUrl } = resolveEventMeta(registration.event);

        await sendRegistrationConfirmationEmail({
          to: registration.user.email,
          runnerName: registration.shippingName || registration.user.name,
          eventTitle: registration.event.title,
          eventSlug: registration.event.slug,
          eventDates,
          eventUrl,
          distance: registration.distance,
          bibNumber: registration.bibNumber,
          amountInPaise: payment.amountInPaise,
          orderId: payment.razorpayOrderId ?? undefined,
          activityType: registration.activityType ?? undefined,
          shippingAddress: [
            registration.shippingLine1,
            registration.shippingLine2,
            registration.shippingCity,
            registration.shippingState,
            registration.shippingPincode,
          ]
            .filter(Boolean)
            .join(", "),
          shippingPhone: registration.shippingPhone || registration.user.phone || undefined,
        }).catch((err) => {
          logger.error("[Webhook] Failed to send confirmation email on order.paid", { error: err });
        });

        logger.info("[Webhook] Confirmed registration via webhook", {
          registrationId: registration.id,
          bibNumber: registration.bibNumber,
        });
      } catch (err) {
        logger.error("[Webhook] Failed to update registration or send email", err, { orderId, paymentId });
      }
    } else {
      logger.info("[Webhook] Payment record not immediately found in DB, queuing background sync", { orderId, paymentId });
      setImmediate(() => {
        void syncUserAndPaymentData().catch(() => null);
      });
    }
  }

  response.json({ received: true });
}
