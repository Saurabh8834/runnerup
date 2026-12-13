import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "./config/env.js";
import { requestTraceMiddleware } from "./middleware/request-trace.js";
import { adminRouter } from "./routes/admin.routes.js";
import { certificateRouter } from "./routes/certificate.routes.js";
import { adminContentRouter, contentRouter } from "./routes/content.routes.js";
import { dashboardRouter } from "./routes/dashboard.routes.js";
import { eventRouter } from "./routes/event.routes.js";
import { paymentRouter } from "./routes/payment.routes.js";
import { prizeRouter } from "./routes/prize.routes.js";
import { partnerRouter } from "./routes/partner.routes.js";
import { referralRouter } from "./routes/referral.routes.js";
import { registrationRouter } from "./routes/registration.routes.js";
import { subscriberRouter } from "./routes/subscriber.routes.js";
import { recordDownload } from "./services/download-tracker.service.js";
import { uploadRouter } from "./routes/upload.routes.js";
import { userRouter } from "./routes/user.routes.js";
import { ApiError } from "./utils/api-error.js";
import { logger } from "./utils/logger.js";

export const app = express();
const allowedOrigins = new Set(env.allowedOrigins);

function isAllowedOrigin(origin: string | undefined) {
  if (!origin) {
    return true;
  }

  const normalized = origin.replace(/\/$/, "");
  if (allowedOrigins.has(normalized)) {
    return true;
  }

  if (env.nodeEnv !== "production") {
    try {
      const url = new URL(normalized);
      return url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    } catch {
      return false;
    }
  }

  return false;
}

app.use(requestTraceMiddleware);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      callback(null, true);
      return;
    }

    callback(null, false);
  },
  credentials: true,
}));
app.use("/api/payments/webhook", express.raw({ type: "application/json" }));
// 15mb: allows high-res phone screenshots & GPS activity photos without 413 Payload Too Large
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb", extended: true }));

app.get(["/health", "/api/health"], (_request, response) => {
  response.json({ status: "ok", service: "runnerup-api" });
});

app.get("/", (_request, response) => {
  response.json({
    service: "runnerup-api",
    status: "ok",
    health: "/health",
    docs: "API routes are under /api/*",
  });
});

// Ensure local storage directory exists for user proof and activity uploads
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsRoot = path.join(process.cwd(), "uploads");
const backendUploadsRoot = path.join(process.cwd(), "backend", "uploads");
const distUploadsRoot = path.resolve(__dirname, "..", "uploads");

for (const dir of [uploadsRoot, backendUploadsRoot, distUploadsRoot]) {
  const pDir = path.join(dir, "proofs");
  if (!fs.existsSync(pDir)) {
    try {
      fs.mkdirSync(pDir, { recursive: true });
    } catch {
      // ignore
    }
  }
}

// Serve /uploads static assets with 30-day edge cache only for existing files (never cache 404s)
const setUploadStaticHeaders = (res: Response) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Cache-Control", "public, max-age=2592000, immutable");
};

app.use(
  "/uploads",
  (_req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
    next();
  },
  express.static(uploadsRoot, { setHeaders: setUploadStaticHeaders }),
  express.static(backendUploadsRoot, { setHeaders: setUploadStaticHeaders }),
  express.static(distUploadsRoot, { setHeaders: setUploadStaticHeaders }),
  (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(404).json({ error: { message: "Uploaded file not found" } });
  }
);


app.use("/api/admin", adminRouter);
app.use("/api/admin/content", adminContentRouter);
app.use("/api/content", contentRouter);
app.use("/api/events", eventRouter);
app.use("/api/users", userRouter);
app.use("/api/registrations", registrationRouter);
app.use("/api/payments", paymentRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/certificates", certificateRouter);
app.use("/api/uploads", uploadRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/prizes", prizeRouter);
app.use("/api/partners", partnerRouter);
app.use("/api/referrals", referralRouter);
app.use("/api/subscribers", subscriberRouter);

// Lightweight, non-blocking telemetry for certificate & digital bib downloads
app.post("/api/track/download", (req, res) => {
  try {
    const { type, identifier } = req.body || {};
    if (type && identifier) {
      recordDownload(type === "CERTIFICATE" ? "CERTIFICATE" : "BIB", String(identifier));
    }
  } catch {}
  res.json({ success: true });
});

app.use((_request, _response, next) => {
  next(new ApiError(404, "Route not found"));
});

app.use((error: Error, request: Request, response: Response, _next: NextFunction) => {
  void _next;
  const statusCode =
    error instanceof ApiError
      ? error.statusCode
      : "status" in error && typeof (error as any).status === "number"
        ? (error as any).status
        : "statusCode" in error && typeof (error as any).statusCode === "number"
          ? (error as any).statusCode
          : error instanceof SyntaxError
            ? 400
            : 500;

  if (statusCode >= 500) {
    logger.error("[Unhandled Server Error]", error, { path: request.path, method: request.method });
  } else {
    logger.warn(`API Error (${statusCode}): ${error.message}`, { statusCode, path: request.path, method: request.method });
  }

  response.status(statusCode).json({
    error: {
      message: statusCode >= 500 ? "Internal server error" : error.message,
    },
  });
});
