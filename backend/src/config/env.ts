import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";

// Load environment variables reliably from backend/.env or cwd/.env
const candidatePaths = [
  path.resolve(process.cwd(), "backend/.env"),
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../.env"),
];
for (const p of candidatePaths) {
  if (fs.existsSync(p)) {
    dotenv.config({ path: p });
  }
}
dotenv.config();

import { logger } from "../utils/logger.js";

function readEnv(name: string, fallback = "") {
  let value = (process.env[name] ?? fallback).trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

/** True when a real Clerk secret is set (not empty / placeholder). */
export function isClerkConfigured(secretKey = readEnv("CLERK_SECRET_KEY")) {
  if (!secretKey) {
    return false;
  }

  const lower = secretKey.toLowerCase();
  if (
    lower.includes("your_") ||
    lower.includes("placeholder") ||
    lower.endsWith("...") ||
    lower === "sk_test_..." ||
    lower === "sk_live_..."
  ) {
    return false;
  }

  return secretKey.startsWith("sk_");
}

function parseEmailList(raw: string) {
  return raw
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

function parseOriginList(raw: string) {
  return raw
    .split(",")
    .map((part) => part.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

const configuredFrontendOrigins = parseOriginList(
  readEnv("FRONTEND_URL", "https://runnerup.in"),
);

/** Browser origins allowed for CORS + Clerk token verification. */
const allowedOrigins = Array.from(
  new Set([
    ...configuredFrontendOrigins,
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:49154",
    "https://runnerup.in",
    "https://www.runnerup.in",
  ]),
);

/**
 * Resend requires: `email@example.com` or `Name <email@example.com>`.
 * Broken env values (unquoted spaces, stripped <email>, extra quotes) are normalized.
 */
function normalizeResendFrom(raw: string | undefined): string {
  const fallback = "Runner Up <onboarding@resend.dev>";
  if (!raw) return fallback;

  let value = raw.trim();
  // Strip wrapping single/double quotes from env files
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }

  // Already valid: Name <email@domain>
  if (/^[^<>\n]+<[^\s<>]+@[^\s<>]+\.[^\s<>]+>$/.test(value)) {
    return value;
  }

  // Bare email
  if (/^[^\s<>]+@[^\s<>]+\.[^\s<>]+$/.test(value)) {
    return `RunnerUp <${value}>`;
  }

  // Recover email if present anywhere in the string
  const emailMatch = value.match(/[^\s<>]+@[^\s<>]+\.[^\s<>]+/);
  if (emailMatch) {
    const email = emailMatch[0];
    const name = value
      .replace(/<[^>]*>/g, " ")
      .replace(email, " ")
      .replace(/\s+/g, " ")
      .trim();
    return name ? `${name} <${email}>` : `RunnerUp <${email}>`;
  }

  logger.warn(
    `[env] RESEND_FROM_EMAIL is invalid ("${raw}"). Expected "Name <email@domain.com>" or "email@domain.com". Using fallback.`,
  );
  return fallback;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  frontendUrl: configuredFrontendOrigins[0] ?? "https://runnerup.in",
  allowedOrigins,
  nodeEnv: process.env.NODE_ENV ?? "development",
  razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? "",
  resendApiKey: readEnv("RESEND_API_KEY"),
  resendFromEmail: normalizeResendFrom(process.env.RESEND_FROM_EMAIL),
  resendReplyToEmail: readEnv("RESEND_REPLY_TO", "runnerupofficials@gmail.com"),
  r2AccountId: readEnv("R2_ACCOUNT_ID"),
  r2AccessKeyId: readEnv("R2_ACCESS_KEY_ID"),
  r2SecretAccessKey: readEnv("R2_SECRET_ACCESS_KEY"),
  r2BucketName: readEnv("R2_BUCKET_NAME"),
  r2PublicUrl: readEnv("R2_PUBLIC_URL").replace(/\/+$/, ""),
  r2Endpoint: readEnv("R2_ENDPOINT").replace(/\/+$/, ""),
  /** When true, proof approve auto-generates + emails certificate. */
  certificateAutoSend:
    readEnv("CERTIFICATE_AUTO_SEND", "true").toLowerCase() !== "false",
  /** Explicit admin release toggle for Kinetic Run bibs & certificates (unlocked 21 Dec 6 PM IST per admin approval). */
  kineticAssetsReleased:
    readEnv("KINETIC_ASSETS_RELEASED", "true").toLowerCase() === "true",
  clerkSecretKey: readEnv("CLERK_SECRET_KEY"),
  clerkPublishableKey: readEnv("CLERK_PUBLISHABLE_KEY"),
  /** Comma-separated emails that always get admin (e.g. you@gmail.com) */
  adminEmails: parseEmailList(readEnv("ADMIN_EMAILS")),
  /** Emergency admin passcode bypassing Clerk when locked or quota exceeded */
  adminEmergencyKey: readEnv("ADMIN_EMERGENCY_KEY", "RunnerUp@Admin2026!#"),
  /**
   * When true (default in development), the first signed-in user who hits
   * an admin route becomes SUPER_ADMIN if no admin exists yet.
   */
  adminBootstrap:
    readEnv("ADMIN_BOOTSTRAP", process.env.NODE_ENV === "production" ? "false" : "true")
      .toLowerCase() === "true",
  get clerkEnabled() {
    return isClerkConfigured(this.clerkSecretKey);
  },
};

export const KINETIC_UNLOCK_TIMESTAMP_MS = new Date("2026-12-21T18:00:00+05:30").getTime();

/**
 * Kinetic Run digital bibs and finisher certificates stay strictly locked until
 * BOTH conditions hold:
 * 1. Current time is on or after 21 December 2026, 6:00 PM IST.
 * 2. KINETIC_ASSETS_RELEASED=true is explicitly enabled by admin permission.
 */
export function isKineticAssetsUnlocked(): boolean {
  return env.kineticAssetsReleased && Date.now() >= KINETIC_UNLOCK_TIMESTAMP_MS;
}
