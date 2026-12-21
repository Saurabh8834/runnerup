"use client";

import { useAuth, useUser, useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Gift,
  HelpCircle,
  IndianRupee,
  Lock,
  MapPin,
  Medal,
  Plus,
  RefreshCw,
  Route,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Truck,
  UploadCloud,
  Users,
  X,
  LogOut,
  Settings,
  Download,
  Eye,
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { authHeaders, getApiUrl, readApiError, resilientFetch } from "../../lib/api";
import { cn } from "../../lib/cn";
import { parseTimeToSeconds, validateProofForm } from "../../lib/validation";
import { isKineticAssetsUnlocked } from "../../lib/kinetic-release";
import { EventNoticeCard } from "../components/event-notice-card";
import { renderBibCanvas, renderCertCanvas, triggerCanvasDownload } from "../../lib/asset-canvas";
import { getVerifiedRunnerByBib } from "../../lib/official-runners-map";
import { sendDownloadTelemetry } from "../../lib/track-download";
import { optimizeCloudinaryUrl } from "../../lib/cloudinary";
import { ResilientProofImage } from "../components/resilient-proof-image";
import { MyGalleryPanel } from "./my-gallery-panel";

type Registration = {
  id: string;
  bibNumber: string;
  distance: string;
  activityType?: string | null;
  status: string;
  proofStatus: string;
  finishTimeSeconds?: number | null;
  registeredAt: string;
  shippingName?: string | null;
  shippingPhone?: string | null;
  user?: { email?: string | null; phone?: string | null } | null;
  event: { title: string; slug: string; benefits?: string[]; endsAt?: string };
  payment: { status: string; amountInPaise: number } | null;
  proofUpload?: {
    activityImageUrl: string;
    sourceApp: string;
    submittedAt?: string;
    status: string;
    reviewerNote?: string | null;
  } | null;
  certificate?: {
    certificateNumber: string;
    status: string;
    pdfUrl?: string | null;
  } | null;
  medalDelivery?: {
    status: string;
    trackingNumber: string | null;
    trackingUrl?: string | null;
    courier?: string | null;
  } | null;
};

type DbUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  clerkId: string | null;
  role?: string;
  referralCode?: string | null;
  registrations: Registration[];
};

const SOURCE_APPS = [
  "Strava",
  "Garmin Connect",
  "Nike Run Club",
  "Adidas Running",
  "Apple Fitness",
  "Google Fit",
  "MapMyRun",
  "Other",
];

function formatMoney(paise: number) {
  return `₹${(paise / 100).toFixed(0)}`;
}

function parseKm(distStr: string): number {
  if (!distStr) return 5;
  const lower = distStr.toLowerCase().trim();
  if (lower.includes("half") || lower.includes("21.1")) return 21.1;
  if (lower.includes("full") || (lower.includes("marathon") && !lower.includes("half"))) return 42.2;
  const match = distStr.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (match && match[1]) {
    const val = parseFloat(match[1]);
    if (!Number.isNaN(val) && val > 0) return val;
  }
  return 5;
}

function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || Number.isNaN(seconds) || seconds <= 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${String(s).padStart(2, "0")}s`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

function isEligible(reg: Registration) {
  return (
    reg.status === "CONFIRMED" ||
    reg.status === "COMPLETED" ||
    reg.payment?.status === "PAID"
  );
}

function canUpload(reg: Registration) {
  const isOldAirForce =
    reg.event?.slug?.includes("air-force") ||
    reg.event?.title?.toLowerCase()?.includes("air force");

  if (isOldAirForce) return false;

  const isCancerEvent =
    reg.event?.slug?.includes("cancer") ||
    reg.event?.title?.toLowerCase()?.includes("cancer");

  // Proof submission window for National Cancer Awareness Day Challenge closed on 17 Nov 11:59 PM IST
  if (isCancerEvent) return false;

  const isKineticEvent =
    reg.event?.slug?.includes("kinetic") ||
    reg.event?.title?.toLowerCase()?.includes("kinetic");

  if (isKineticEvent && Date.now() > new Date("2026-12-21T11:59:59+05:30").getTime()) {
    return false;
  }

  if (reg.proofStatus === "APPROVED" || reg.proofUpload?.status === "APPROVED") return false;

  return isEligible(reg);
}

function dedupe(rows: Registration[]) {
  const s = new Set<string>();
  return rows.filter((r) => {
    if (s.has(r.id)) return false;
    s.add(r.id);
    return true;
  });
}

async function fileToPayload(file: File): Promise<string> {
  const isImageMime = file.type ? file.type.startsWith("image/") : false;
  const isImageExt = /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(file.name);
  if (!isImageMime && !isImageExt) {
    throw new Error("Please choose an image file (JPEG, PNG, WebP). Screenshots of your running app work best!");
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error("Image file is too large (maximum 25 MB). Please choose a smaller image or screenshot.");
  }

  const compressCanvas = (img: CanvasImageSource, width: number, height: number, maxDim = 1280, quality = 0.76): string => {
    const scale = Math.min(1, maxDim / Math.max(width, height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(width * scale));
    c.height = Math.max(1, Math.round(height * scale));
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Could not get canvas context");
    // White background to prevent black PNG transparency artifacts
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", quality);
  };

  // 1. Hardware-accelerated compression via createImageBitmap
  try {
    if (typeof window !== "undefined" && typeof createImageBitmap === "function") {
      const bmp = await createImageBitmap(file);
      try {
        const compressed = compressCanvas(bmp, bmp.width, bmp.height, 1280, 0.76);
        bmp.close();
        return compressed;
      } catch {
        bmp.close();
      }
    }
  } catch {
    // Non-blocking: proceed to standard HTMLImageElement compression
  }

  // 2. HTMLImageElement fallback (works across iOS Safari, Android Webview, and all mobile browsers)
  try {
    if (typeof window !== "undefined" && typeof URL !== "undefined" && typeof Image !== "undefined") {
      const objectUrl = URL.createObjectURL(file);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          try {
            const compressed = compressCanvas(img, img.naturalWidth || img.width, img.naturalHeight || img.height, 1280, 0.76);
            URL.revokeObjectURL(objectUrl);
            resolve(compressed);
          } catch (e) {
            URL.revokeObjectURL(objectUrl);
            reject(e);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Image load failed"));
        };
        img.src = objectUrl;
      });
      return dataUrl;
    }
  } catch {
    // Non-blocking: proceed to FileReader compression
  }

  // 3. Raw FileReader fallback with secondary canvas compression
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawResult = typeof reader.result === "string" ? reader.result : "";
      if (!rawResult) {
        reject(new Error("Could not read image file."));
        return;
      }
      if (/^data:image\/(heic|heif)/i.test(rawResult)) {
        reject(new Error("HEIC images cannot be previewed on this browser. Please take a screenshot or upload a JPG, PNG, or WebP image."));
        return;
      }
      try {
        if (typeof Image !== "undefined") {
          const img = new Image();
          img.onload = () => {
            try {
              resolve(compressCanvas(img, img.naturalWidth || img.width, img.naturalHeight || img.height, 1280, 0.76));
            } catch {
              resolve(rawResult);
            }
          };
          img.onerror = () => resolve(rawResult);
          img.src = rawResult;
          return;
        }
      } catch {}
      resolve(rawResult);
    };
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

export function DashboardClient() {
  const reduce = useReducedMotion();
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { signOut, openUserProfile } = useClerk();
  const router = useRouter();

  const [dbUser, setDbUser] = useState<DbUser | null>(() => {
    try {
      if (typeof window !== "undefined") {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith("ru_cached_user_")) {
            const cached = localStorage.getItem(key);
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed && Array.isArray(parsed.registrations)) return parsed;
            }
          }
        }
      }
    } catch {}
    return null;
  });
  const [downloadingBibId, setDownloadingBibId] = useState<string | null>(null);
  const [downloadingCertId, setDownloadingCertId] = useState<string | null>(null);

  const handleDownloadBib = async (reg: Registration) => {
    const slugLower = (reg.event?.slug || "").toLowerCase();
    const titleLower = (reg.event?.title || "").toLowerCase();
    const isFarmers = slugLower.includes("farmer") || titleLower.includes("farmer");
    const isKinetic = slugLower.includes("kinetic") || titleLower.includes("kinetic");
    const isCancer = slugLower.includes("cancer") || titleLower.includes("cancer");
    if (isFarmers) {
      alert("Digital race bibs will unlock automatically after the challenge concludes on 30 December 2026.");
      return;
    }
    if (isKinetic && !isKineticAssetsUnlocked()) {
      alert("Digital race bibs for Kinetic Run will unlock only after 21 December 2026 at 6:00 PM IST upon official admin permission.");
      return;
    }

    setDownloadingBibId(reg.id);
    try {
      const isIaf = slugLower.includes("air-force") || slugLower.includes("airforce") || titleLower.includes("air force");
      const cleanBib = (reg.bibNumber || "").replace(/\D/g, "");
      const official = isIaf ? getVerifiedRunnerByBib(cleanBib) : null;
      const runnerName = (reg.shippingName || dbUser?.name || user?.fullName || user?.firstName || official?.name || "Runner").trim();
      const distance = reg.distance || official?.distance || "5 KM";
      const canvas = await renderBibCanvas({
        runnerName,
        distance,
        positionStr: reg.bibNumber || "1001",
        isCancerEvent: isCancer,
        isKineticEvent: isKinetic,
        category: reg.activityType || "Running",
      });
      const safeName = runnerName.replace(/[^a-zA-Z0-9]/g, "_");
      await triggerCanvasDownload(canvas, `RunnerUp_Bib_${safeName}_${reg.bibNumber}.jpg`);
      sendDownloadTelemetry("BIB", reg.bibNumber);
    } catch (e) {
      console.error("Failed to download bib", e);
      alert("Could not download bib. Please try again.");
    } finally {
      setDownloadingBibId(null);
    }
  };

  const handleDownloadCert = async (reg: Registration) => {
    const slugLower = (reg.event?.slug || "").toLowerCase();
    const titleLower = (reg.event?.title || "").toLowerCase();
    const isFarmers = slugLower.includes("farmer") || titleLower.includes("farmer");
    const isKinetic = slugLower.includes("kinetic") || titleLower.includes("kinetic");
    const isCancer = slugLower.includes("cancer") || titleLower.includes("cancer");
    if (isFarmers) {
      alert("Finisher certificates will unlock automatically after the challenge concludes on 30 December 2026.");
      return;
    }
    if (isKinetic && !isKineticAssetsUnlocked()) {
      alert("Finisher certificates for Kinetic Run will unlock only after 21 December 2026 at 6:00 PM IST upon official admin permission.");
      return;
    }

    setDownloadingCertId(reg.id);
    try {
      const isIaf = slugLower.includes("air-force") || slugLower.includes("airforce") || titleLower.includes("air force");

      const cleanBib = (reg.bibNumber || "").replace(/\D/g, "");
      const official = isIaf ? getVerifiedRunnerByBib(cleanBib) : null;
      const runnerName = (reg.shippingName || dbUser?.name || user?.fullName || user?.firstName || official?.name || "Runner").trim();
      const distance = reg.distance || official?.distance || "5 KM";
      const certNum = reg.certificate?.certificateNumber || (isKinetic ? `CERT-KRUN-${cleanBib}` : isCancer ? `CERT-NCAD-${cleanBib}` : `CERT-IAF26-${cleanBib}`);
      const canvas = await renderCertCanvas({
        runnerName,
        distance,
        dateStr: isKinetic ? "21 Dec 2026" : isCancer ? "15 Nov 2026" : "31  /  10  /  2026",
        isCancerEvent: isCancer,
        isKineticEvent: isKinetic,
        category: reg.activityType || "Running",
        certificateNumber: certNum,
        finishTimeSeconds: reg.finishTimeSeconds ?? undefined,
      });
      const safeName = runnerName.replace(/[^a-zA-Z0-9]/g, "_");
      await triggerCanvasDownload(canvas, `RunnerUp_Certificate_${safeName}_${isKinetic ? "Kinetic2026" : isCancer ? "Cancer2026" : "IAF"}.jpg`);
      sendDownloadTelemetry("CERTIFICATE", certNum);
      if (reg.bibNumber) sendDownloadTelemetry("CERTIFICATE", reg.bibNumber);
    } catch (e) {
      console.error("Failed to download certificate", e);
      alert("Could not download certificate. Please try again.");
    } finally {
      setDownloadingCertId(null);
    }
  };

  const [loading, setLoading] = useState(!dbUser);
  const dbUserRef = useRef<DbUser | null>(dbUser);
  dbUserRef.current = dbUser;
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"active" | "trophies" | "gallery" | "refer">("active");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    if (
      requestedTab === "gallery" ||
      requestedTab === "trophies" ||
      requestedTab === "refer" ||
      requestedTab === "active"
    ) {
      setActiveTab(requestedTab);
    }
  }, []);

  // Proof upload modal/drawer state
  const [proofRegId, setProofRegId] = useState<string | null>(null);
  const [proofUrl, setProofUrl] = useState("");
  const [proofFileName, setProofFileName] = useState<string | null>(null);
  const [sourceApp, setSourceApp] = useState("Strava");
  const [finishHours, setFinishHours] = useState("");
  const [finishMinutes, setFinishMinutes] = useState("");
  const [finishSeconds, setFinishSeconds] = useState("");
  const [proofMessage, setProofMessage] = useState<string | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedAwbId, setCopiedAwbId] = useState<string | null>(null);

  // Success Confirmation Popup & Full Image Zoom Lightbox
  const [proofSuccessModal, setProofSuccessModal] = useState<{
    open: boolean;
    eventTitle: string;
    distance: string;
    bibNumber: string;
    finishTime: string;
    sourceApp: string;
    imageUrl?: string;
  } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  function handleCopyAwb(awb: string, id: string) {
    if (!awb) return;
    navigator.clipboard.writeText(awb).then(() => {
      setCopiedAwbId(id);
      setTimeout(() => setCopiedAwbId(null), 2000);
    });
  }
  const seq = useRef(0);

  const hoursInputRef = useRef<HTMLInputElement | null>(null);
  const minutesInputRef = useRef<HTMLInputElement | null>(null);
  const secondsInputRef = useRef<HTMLInputElement | null>(null);

  function handleTimePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text");
    if (!text) return;
    const parsedSecs = parseTimeToSeconds(text);
    if (parsedSecs && parsedSecs > 0) {
      e.preventDefault();
      const h = Math.floor(parsedSecs / 3600);
      const m = Math.floor((parsedSecs % 3600) / 60);
      const s = parsedSecs % 60;
      setFinishHours(h > 0 ? String(h).padStart(2, "0") : "");
      setFinishMinutes(String(m).padStart(2, "0"));
      setFinishSeconds(String(s).padStart(2, "0"));
    }
  }

  const formattedTimePreview = useMemo(() => {
    const h = parseInt(finishHours, 10) || 0;
    const m = parseInt(finishMinutes, 10) || 0;
    const s = parseInt(finishSeconds, 10) || 0;
    if (!finishHours && !finishMinutes && !finishSeconds) return null;
    if (h === 0 && m === 0 && s === 0) return null;

    const parts: string[] = [];
    if (h > 0) parts.push(`${h} hr${h > 1 ? "s" : ""}`);
    if (m > 0 || h > 0) parts.push(`${m} min${m !== 1 ? "s" : ""}`);
    if (s > 0 || (!h && !m)) parts.push(`${s} sec${s !== 1 ? "s" : ""}`);

    const digital = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return { label: parts.join(" "), digital };
  }, [finishHours, finishMinutes, finishSeconds]);

  const load = useCallback(async (retryCount = 0) => {
    const id = ++seq.current;
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    if (!dbUserRef.current) setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Could not get session token.");
      // Fire-and-forget sync in background so dashboard load is immediate and never delayed
      const hasSynced = typeof window !== "undefined" && user?.id ? sessionStorage.getItem(`ru_synced_${user.id}`) : null;
      if (!hasSynced && user?.id) {
        resilientFetch("/api/users/sync", {
          method: "POST",
          headers: authHeaders(token, { "x-user-email": user?.primaryEmailAddress?.emailAddress || "" }),
          body: JSON.stringify({
            clerkId: user?.id,
            email: user?.primaryEmailAddress?.emailAddress,
            name: user?.fullName ?? user?.firstName,
            phone: user?.primaryPhoneNumber?.phoneNumber,
            avatarUrl: user?.imageUrl,
          }),
        }).catch(() => null);
        if (typeof window !== "undefined") {
          try { sessionStorage.setItem(`ru_synced_${user.id}`, "1"); } catch {}
        }
      }
      const emailParam = user?.primaryEmailAddress?.emailAddress ? `?email=${encodeURIComponent(user.primaryEmailAddress.emailAddress)}` : "";
      const res = await resilientFetch(`/api/users/me${emailParam}`, {
        headers: authHeaders(token, {
          "x-user-email": user?.primaryEmailAddress?.emailAddress || "",
        }),
      });
      if (!res.ok) throw new Error(await readApiError(res, "Could not load dashboard"));
      const json = await res.json();
      if (seq.current === id && json?.data) {
        setDbUser(json.data as DbUser);
        setError(null);
        try {
          if (typeof window !== "undefined") {
            if (user?.id) localStorage.setItem(`ru_cached_user_${user.id}`, JSON.stringify(json.data));
            if (user?.primaryEmailAddress?.emailAddress) {
              localStorage.setItem(`ru_cached_user_${user.primaryEmailAddress.emailAddress.toLowerCase()}`, JSON.stringify(json.data));
            }
          }
        } catch {}
      }
    } catch (err: any) {
      // Auto-retry with backoff on transient network lag
      if (retryCount < 2) {
        setTimeout(() => void load(retryCount + 1), 1500 * (retryCount + 1));
        return;
      }
      if (seq.current === id) {
        // If we already have user data from cache, keep it visible and do not break the dashboard
        setError((prev) => {
          if (dbUserRef.current && dbUserRef.current.registrations?.length > 0) return null;
          return err instanceof Error ? err.message : "Failed to load";
        });
      }
    } finally {
      if (seq.current === id) setLoading(false);
    }
  }, [getToken, isSignedIn, user?.id, user?.primaryEmailAddress?.emailAddress]);

  const loadMe = useCallback(async () => {
    const id = ++seq.current;
    if (!isSignedIn) return;
    try {
      const token = await getToken();
      if (!token) return;
      const emailParam = user?.primaryEmailAddress?.emailAddress ? `?email=${encodeURIComponent(user.primaryEmailAddress.emailAddress)}` : "";
      const res = await resilientFetch(`/api/users/me${emailParam}`, {
        headers: authHeaders(token, {
          "x-user-email": user?.primaryEmailAddress?.emailAddress || "",
        }),
      });
      if (!res.ok) return;
      const json = await res.json();
      if (seq.current === id && json?.data) {
        setDbUser(json.data as DbUser);
        try {
          if (typeof window !== "undefined") {
            if (user?.id) localStorage.setItem(`ru_cached_user_${user.id}`, JSON.stringify(json.data));
            if (user?.primaryEmailAddress?.emailAddress) {
              localStorage.setItem(`ru_cached_user_${user.primaryEmailAddress.emailAddress.toLowerCase()}`, JSON.stringify(json.data));
            }
          }
        } catch {}
      }
    } catch {
      // keep last known state
    }
  }, [getToken, isSignedIn, user?.id, user?.primaryEmailAddress?.emailAddress]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      try {
        const idKey = user?.id ? localStorage.getItem(`ru_cached_user_${user.id}`) : null;
        const emailKey = user?.primaryEmailAddress?.emailAddress ? localStorage.getItem(`ru_cached_user_${user.primaryEmailAddress.emailAddress.toLowerCase()}`) : null;
        const cached = idKey || emailKey;
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && Array.isArray(parsed.registrations) && parsed.registrations.length > 0) {
            setDbUser(parsed);
            setLoading(false);
          }
        }
      } catch {}
    }
  }, [isLoaded, isSignedIn, user?.id, user?.primaryEmailAddress?.emailAddress]);

  useEffect(() => {
    // Safety watchdog: ensure athlete dashboard is never stuck in loading spinner under any network condition
    const timer = setTimeout(() => {
      setLoading(false);
    }, 3500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      const t = setTimeout(() => void load(), 0);
      return () => clearTimeout(t);
    }
  }, [isLoaded, load]);

  const registrations = useMemo(() => dedupe(dbUser?.registrations ?? []), [dbUser]);
  const userEmail = user?.primaryEmailAddress?.emailAddress?.toLowerCase();
  const isAdmin =
    dbUser?.role === "ADMIN" ||
    dbUser?.role === "SUPER_ADMIN" ||
    userEmail === "sourav06556@gmail.com" ||
    userEmail === "realblack009@gmail.com";
  const isAdminDemoUser =
    userEmail === "sourav06556@gmail.com" ||
    dbUser?.email?.toLowerCase() === "sourav06556@gmail.com" ||
    dbUser?.role === "SUPER_ADMIN";


  // Categorize registrations for clean tabs
  const activeRegistrations = useMemo(() => {
    return registrations.filter((r) => r.status !== "CANCELLED");
  }, [registrations]);

  const trophyRegistrations = useMemo(() => {
    return registrations.filter((r) => {
      const slugLower = (r.event?.slug || "").toLowerCase();
      const titleLower = (r.event?.title || "").toLowerCase();
      const isFarmers = slugLower.includes("farmer") || titleLower.includes("farmer");
      const isKinetic = slugLower.includes("kinetic") || titleLower.includes("kinetic");
      const isIaf = !isFarmers && !isKinetic && (slugLower.includes("air-force") || slugLower.includes("airforce") || titleLower.includes("air force"));
      const isCancer = !isFarmers && !isKinetic && (slugLower.includes("cancer") || titleLower.includes("cancer"));

      // Upcoming Challenges: Farmers Day stays locked until concluded; Kinetic unlocks on official admin release
      if (isFarmers) {
        return false;
      }
      if (isKinetic) {
        return (
          isKineticAssetsUnlocked() &&
          (r.proofStatus === "APPROVED" ||
            r.proofUpload?.status === "APPROVED" ||
            Boolean(r.certificate) ||
            Boolean(r.medalDelivery?.trackingNumber) ||
            r.status === "COMPLETED")
        );
      }

      // Concluded IAF event: confirmed/paid runners have trophies/certificates/medal tracking
      if (isIaf) {
        return (
          r.proofStatus === "APPROVED" ||
          Boolean(r.certificate) ||
          Boolean(r.medalDelivery?.trackingNumber) ||
          r.status === "COMPLETED"
        );
      }

      // National Cancer Awareness Day Challenge: Unlocked for all approved finishers
      if (isCancer) {
        return r.proofStatus === "APPROVED";
      }

      // Default for any other event
      return false;
    });
  }, [registrations]);

  const totalKmRun = useMemo(() => {
    return activeRegistrations.reduce((acc, r) => acc + parseKm(r.distance), 0);
  }, [activeRegistrations]);

  const verifiedFinishesCount = useMemo(() => {
    return registrations.filter((r) => r.proofStatus === "APPROVED").length;
  }, [registrations]);

  const hasPending = useMemo(
    () =>
      registrations.some(
        (r) => r.payment?.status === "CREATED" || r.proofStatus === "SUBMITTED",
      ),
    [registrations],
  );

  useEffect(() => {
    if (!hasPending || !isLoaded) return;
    let pollCount = 0;
    const maxPolls = 6; // Limit to 6 polls (~12 min) to protect Neon DB compute and prevent infinite loops

    const interval = setInterval(() => {
      // Never poll database if tab is minimized or hidden in background
      if (typeof document !== "undefined" && document.hidden) return;
      pollCount++;
      if (pollCount > maxPolls) {
        clearInterval(interval);
        return;
      }
      void loadMe();
    }, 120_000); // 2-minute interval instead of 30s

    // Refresh immediately on-demand when user returns to active tab
    function handleVisibility() {
      if (typeof document !== "undefined" && !document.hidden) {
        void loadMe();
      }
    }
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [hasPending, isLoaded, loadMe]);

  async function handleRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function onPickFile(file: File | null) {
    setProofError(null);
    setProofFileName(null);
    setProofUrl("");
    if (!file) return;
    try {
      setProofBusy(true);
      setProofUrl(await fileToPayload(file));
      setProofFileName(file.name);
    } catch (err: any) {
      setProofError(err instanceof Error ? err.message : "Could not read image");
    } finally {
      setProofBusy(false);
    }
  }

  async function submitProof(e: FormEvent) {
    e.preventDefault();
    if (!proofRegId) return;

    const activeReg = registrations.find((r) => r.id === proofRegId);
    if (activeReg?.proofStatus === "APPROVED" || activeReg?.proofUpload?.status === "APPROVED") {
      setProofError("Your proof is already approved and verified. Uploading another proof is disabled.");
      return;
    }
    const isOldAirForce =
      activeReg?.event?.slug?.includes("air-force") ||
      activeReg?.event?.title?.toLowerCase()?.includes("air force");

    if (isOldAirForce) {
      setProofError("GPS proof submission for the Indian Air Force Day Virtual Marathon officially closed at 11:00 AM IST on 31 October 2026.");
      return;
    }

    const isCancer =
      activeReg?.event?.slug?.includes("cancer") ||
      activeReg?.event?.title?.toLowerCase()?.includes("cancer");

    if (isCancer) {
      setProofError("GPS proof submission window for National Cancer Awareness Day Challenge closed on 17 November 2026 at 11:59 PM IST. New submissions are forbidden.");
      return;
    }

    const isKineticEvent =
      activeReg?.event?.slug?.includes("kinetic") ||
      activeReg?.event?.title?.toLowerCase()?.includes("kinetic");
    if (isKineticEvent && Date.now() > new Date("2026-12-21T11:59:59+05:30").getTime()) {
      setProofError("GPS proof submission window for Kinetic Run Virtual Challenge 2026 closed on 21 December 2026 at 11:59 AM IST.");
      return;
    }

    try {
      const token = await getToken();
      if (!token) throw new Error("Please sign in again to submit proof.");
      let url = proofUrl.trim() || activeReg?.proofUpload?.activityImageUrl?.trim() || "";

      const errors = validateProofForm({
        proofUrl: url,
        sourceApp,
        finishHours,
        finishMinutes,
        finishSeconds,
      });

      const firstError = Object.values(errors).find(Boolean);
      if (firstError) {
        throw new Error(firstError);
      }

      if (url.startsWith("data:") || url.startsWith("https://") || url.startsWith("http://")) {
        if (url.startsWith("data:")) {
          try {
            const up = await resilientFetch("/api/uploads/image", {
              method: "POST",
              timeoutMs: 40000,
              headers: authHeaders(token, {
                "x-user-email": user?.primaryEmailAddress?.emailAddress || dbUser?.email || activeReg?.user?.email || "",
              }),
              body: JSON.stringify({ file: url, folder: "runnerup/proofs" }),
            });
            if (up.ok) {
              const upJson = await up.json();
              if (upJson.data?.url) {
                url = upJson.data.url;
              }
            }
          } catch (uploadErr) {
            // Non-blocking: If Cloudinary or upload proxy has an issue, proceed with submitting the inline compressed proof!
            console.warn("Cloudinary upload failed, submitting proof inline:", uploadErr);
          }
        }
      }

      const h = Math.max(0, parseInt(finishHours, 10) || 0);
      const m = Math.max(0, parseInt(finishMinutes, 10) || 0);
      const s = Math.max(0, parseInt(finishSeconds, 10) || 0);
      const totalSecs = h * 3600 + m * 60 + s;

      if (totalSecs <= 0) {
        throw new Error("Please enter your exact finish time (Hours, Minutes, Seconds) shown in your activity screenshot.");
      }

      if (totalSecs < 60) {
        throw new Error("Finish time cannot be under 1 minute. Please enter the exact finish time from your screenshot.");
      }

      const secs = totalSecs;

      const res = await resilientFetch(`/api/registrations/${proofRegId}/proof`, {
        method: "POST",
        timeoutMs: 40000,
        headers: authHeaders(token, {
          "x-user-email": user?.primaryEmailAddress?.emailAddress || dbUser?.email || activeReg?.user?.email || "",
        }),
        body: JSON.stringify({
          activityImageUrl: url,
          sourceApp: sourceApp.trim() || "Strava",
          finishTimeSeconds: secs,
          phone: user?.primaryPhoneNumber?.phoneNumber || dbUser?.phone || activeReg?.shippingPhone || undefined,
          email: user?.primaryEmailAddress?.emailAddress || dbUser?.email || activeReg?.user?.email || undefined,
        }),
      });

      if (!res.ok) {
        throw new Error(await readApiError(res, "Proof submission failed. Please try again."));
      }

      const submitJson = await res.json().catch(() => null);
      const savedImageUrl =
        (submitJson?.data?.proofUpload?.activityImageUrl as string | undefined) || url;

      const recordedFormattedTime = formattedTimePreview?.digital || (secs ? formatDuration(secs) : "Recorded via GPS");

      setProofSuccessModal({
        open: true,
        eventTitle: activeReg?.event.title || "Virtual Challenge",
        distance: activeReg?.distance || "Race",
        bibNumber: activeReg?.bibNumber || "—",
        finishTime: recordedFormattedTime,
        sourceApp: sourceApp.trim() || "Strava",
        imageUrl: savedImageUrl,
      });

      setProofMessage("🎉 Proof submitted successfully! Your GPS activity has been safely recorded and queued for post-event audit.");
      setProofRegId(null);
      setProofUrl("");
      setProofFileName(null);
      setFinishHours("");
      setFinishMinutes("");
      setFinishSeconds("");
      await load();
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : "Proof submit failed";
      if (msg.toLowerCase().includes("already submitted")) {
        setProofSuccessModal({
          open: true,
          eventTitle: activeReg?.event.title || "Virtual Challenge",
          distance: activeReg?.distance || "Race",
          bibNumber: activeReg?.bibNumber || "—",
          finishTime: activeReg?.finishTimeSeconds ? formatDuration(activeReg.finishTimeSeconds) : "Recorded via GPS",
          sourceApp: activeReg?.proofUpload?.sourceApp || "Strava",
          imageUrl: activeReg?.proofUpload?.activityImageUrl,
        });
        setProofMessage("Your activity proof has already been submitted and is safely stored in our audit queue!");
        setProofRegId(null);
        await load();
      } else {
        setProofError(msg);
      }
    } finally {
      setProofBusy(false);
    }
  }

  function handleCopyReferral() {
    const code = dbUser?.referralCode || user?.id?.slice(-6) || "runnerup";
    const link = `https://runnerup.in/register?ref=${code}`;
    void navigator.clipboard.writeText(link);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  }

  if (!dbUser && (!isLoaded || loading)) {
    return (
      <div className="min-h-[75vh] w-full bg-[#090d16] text-white flex items-center justify-center pt-28 pb-20 relative overflow-hidden">
        <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-sky-500/20 blur-[120px]" />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-3 border-white/20 border-t-sky-400" />
          <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-400">Loading Athlete Profile...</p>
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="w-full min-h-[80vh] bg-[#090d16] text-white pt-28 sm:pt-32 pb-20 relative overflow-hidden flex items-center justify-center">
        <div className="pointer-events-none absolute h-96 w-96 rounded-full bg-sky-500/20 blur-[140px]" />
        <div className="mx-auto max-w-xl px-4 text-center relative z-10">
          <div className="rounded-[28px] border border-white/20 bg-white/[0.06] p-8 sm:p-12 backdrop-blur-3xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.3),0_25px_60px_rgba(0,0,0,0.8)]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-400 border border-sky-400/30 shadow-inner">
              <Users className="h-8 w-8" />
            </div>
            <h1 className="mt-5 font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
              Athlete Sign In Required
            </h1>
            <p className="mx-auto mt-3 max-w-md text-xs sm:text-sm leading-relaxed text-slate-300 font-medium">
              Access your registered race bibs, GPS proof submission portal, medal tracking, and official verified certificates.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link className="neon-btn-blue rounded-full px-7 py-3.5 text-xs font-black uppercase tracking-wider text-white shadow-xl" href="/sign-in">
                Sign In Now
              </Link>
              <Link className="rounded-full border border-white/20 bg-white/[0.08] px-7 py-3.5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-xl hover:bg-white/20 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]" href="/sign-up">
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const name = dbUser?.name || user?.fullName || user?.firstName || "Runner";
  const firstName = name.split(" ")[0];

  return (
    <div className="w-full min-h-screen bg-[#14242a] text-white relative overflow-hidden isolate">
      {/* ─── Ambient Radiant Aurora Orbs ─── */}
      <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 -z-10 h-[500px] w-[800px] rounded-full bg-[#244855]/40 blur-[150px]" />
      <div className="pointer-events-none absolute top-1/2 right-10 -z-10 h-[400px] w-[400px] rounded-full bg-[#e64833]/15 blur-[140px]" />
      <div className="pointer-events-none absolute bottom-20 left-10 -z-10 h-[350px] w-[350px] rounded-full bg-[#90aead]/15 blur-[130px]" />

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 1: ATHLETE FROSTED GLASS HERO & METRICS (MOBILE OPTIMIZED)
      ═══════════════════════════════════════════════════════════════ */}
      <section className="relative w-full pt-20 sm:pt-28 pb-6 sm:pb-10">
        <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
          
          {/* Athlete Glass Hero Card */}
          <div className="relative overflow-hidden rounded-3xl sm:rounded-[28px] border border-[#90aead]/20 bg-[#172c34]/90 p-4.5 sm:p-8 backdrop-blur-3xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.1),0_20px_50px_rgba(0,0,0,0.6),0_0_30px_rgba(230,72,51,0.1)]">
            {/* Top Specular Neon Energy Strip */}
            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#e64833] via-[#874f41] to-[#90aead] opacity-90" />

            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between pt-1">
              
              {/* Profile Bio */}
              <div className="flex items-center gap-3.5 sm:gap-5">
                <div className="relative flex h-14 w-14 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#e64833] via-[#874f41] to-[#244855] font-black text-[#fbe9d0] text-lg sm:text-2xl shadow-xl ring-2 sm:ring-4 ring-[#e64833]/40">
                  {user?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.imageUrl}
                      alt={name}
                      className="h-full w-full rounded-2xl object-cover"
                    />
                  ) : (
                    name.slice(0, 2).toUpperCase()
                  )}
                  {verifiedFinishesCount > 0 && (
                    <span className="absolute -bottom-1 -right-1 sm:-bottom-1.5 sm:-right-1.5 flex h-5 w-5 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-amber-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg border-2 border-[#14242a]">
                      🥇
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="rounded-full bg-[#e64833]/25 border border-[#e64833]/50 px-2.5 py-0.5 text-[0.6rem] sm:text-[0.65rem] font-black uppercase tracking-wider text-[#fbe9d0] shadow-[0_0_10px_rgba(230,72,51,0.3)]">
                      {isAdmin ? "Admin Ops" : "Verified Athlete ⚡"}
                    </span>
                    {verifiedFinishesCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[0.6rem] sm:text-[0.65rem] font-bold uppercase tracking-wider text-emerald-300">
                        <ShieldCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-emerald-400" /> Finisher
                      </span>
                    )}
                  </div>
                  <h1 className="mt-1 font-display text-xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)] truncate">
                    Welcome Back, {firstName}
                  </h1>
                  <p className="text-[0.75rem] sm:text-xs text-slate-300 font-medium truncate mt-0.5">
                    {user?.primaryEmailAddress?.emailAddress}
                  </p>
                </div>
              </div>

              {/* 3 Frosted Glass Metric Tiles (Mobile Ergonomic) */}
              <div className="grid grid-cols-3 gap-2 sm:gap-4 border-t border-white/10 pt-3.5 lg:border-t-0 lg:pt-0">
                <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-2.5 sm:p-4 text-center backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-all hover:bg-white/[0.08]">
                  <p className="text-[0.6rem] sm:text-[0.65rem] font-bold uppercase tracking-wider text-slate-400 truncate">
                    Distance
                  </p>
                  <p className="mt-0.5 sm:mt-1 font-mono text-lg sm:text-2xl lg:text-3xl font-black text-white drop-shadow-[0_0_12px_rgba(230,72,51,0.5)]">
                    {totalKmRun} <span className="text-[0.65rem] sm:text-xs font-bold text-[#e64833]">KM</span>
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-2.5 sm:p-4 text-center backdrop-blur-xl shadow-[inset_0_1px_0_rgba(251,191,36,0.25)] transition-all hover:bg-amber-500/15">
                  <p className="text-[0.6rem] sm:text-[0.65rem] font-bold uppercase tracking-wider text-amber-300 truncate">
                    Medals
                  </p>
                  <p className="mt-0.5 sm:mt-1 font-mono text-lg sm:text-2xl lg:text-3xl font-black text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.5)]">
                    {verifiedFinishesCount} <span className="text-sm sm:text-base">🏅</span>
                  </p>
                </div>

                <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-2.5 sm:p-4 text-center backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-all hover:bg-white/[0.08]">
                  <p className="text-[0.6rem] sm:text-[0.65rem] font-bold uppercase tracking-wider text-slate-400 truncate">
                    Races
                  </p>
                  <p className="mt-0.5 sm:mt-1 font-mono text-lg sm:text-2xl lg:text-3xl font-black text-[#90aead] drop-shadow-[0_0_12px_rgba(144,174,173,0.5)]">
                    {activeRegistrations.length}
                  </p>
                </div>
              </div>
            </div>

            {/* Glass Action Bar Strip (Mobile Optimized) */}
            <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-white/10 pt-3.5 sm:pt-4">
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
                <span>GPS Activity Sync · Verified Timings · Doorstep Medal Delivery</span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-1 sm:flex-initial">
                  <Link
                    className="neon-btn-blue flex-1 sm:flex-initial justify-center rounded-full px-4 sm:px-5 py-2 sm:py-2.5 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg inline-flex items-center gap-1.5"
                    href="/events"
                  >
                    <Plus className="h-3.5 w-3.5" /> <span>Join Race</span>
                  </Link>
                  {isAdmin && (
                    <Link
                      className="rounded-full border border-white/20 bg-white/[0.08] px-3 sm:px-3.5 py-2 sm:py-2.5 text-xs font-bold text-white hover:bg-white/20 backdrop-blur-xl shrink-0"
                      href="/admin"
                    >
                      Admin
                    </Link>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => void handleRefresh()}
                    disabled={refreshing}
                    className="h-9 w-9 sm:h-auto sm:w-auto rounded-full border border-white/15 bg-white/[0.06] p-2 sm:px-3.5 sm:py-2 text-xs font-bold text-slate-200 hover:bg-white/15 hover:text-white backdrop-blur-xl transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    type="button"
                    title="Refresh Data"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>
                  <button
                    onClick={() => openUserProfile()}
                    className="h-9 w-9 sm:h-auto sm:w-auto rounded-full border border-white/15 bg-white/[0.06] p-2 sm:px-3 sm:py-2 text-xs font-bold text-slate-300 hover:bg-white/15 hover:text-white backdrop-blur-xl cursor-pointer inline-flex items-center justify-center"
                    type="button"
                    title="Account Settings"
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => void signOut(() => router.push("/"))}
                    className="h-9 w-9 sm:h-auto sm:w-auto rounded-full border border-rose-500/40 bg-rose-500/15 p-2 sm:px-3.5 sm:py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/25 hover:text-white backdrop-blur-xl cursor-pointer inline-flex items-center justify-center gap-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
                    type="button"
                    title="Sign out"
                  >
                    <LogOut className="h-3.5 w-3.5 text-rose-300" />
                    <span className="hidden sm:inline">Sign out</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mt-3.5 sm:mt-4 flex items-center justify-between rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 sm:p-4 text-xs sm:text-sm font-bold text-rose-200 backdrop-blur-xl">
              <span>{error}</span>
              <button
                onClick={() => void load()}
                className="font-black underline cursor-pointer"
                type="button"
              >
                Retry
              </button>
            </div>
          )}

          {/* Success Proof Message */}
          {proofMessage && (
            <div className="mt-3.5 sm:mt-4 flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 sm:p-4 text-xs sm:text-sm font-bold text-emerald-200 backdrop-blur-xl shadow-[0_0_15px_rgba(52,211,153,0.2)]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{proofMessage}</span>
            </div>
          )}

          {/* Frosted Glass Navigation Tabs (Mobile Clean Responsive) */}
          <div className="mt-5 sm:mt-6 rounded-2xl sm:rounded-full bg-black/40 p-1 border border-white/10 backdrop-blur-2xl flex items-center gap-1 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setActiveTab("active")}
              className={`flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl sm:rounded-full px-3.5 sm:px-5 py-2.5 text-xs font-black uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "active"
                  ? "bg-gradient-to-r from-[#e64833]/40 via-[#874f41]/35 to-[#e64833]/20 border border-[#e64833]/80 text-[#fbe9d0] shadow-[0_0_18px_rgba(230,72,51,0.35),inset_0_1px_1px_rgba(255,255,255,0.3)] backdrop-blur-xl"
                  : "text-slate-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <Route className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#e64833]" />
              <span>
                <span className="sm:hidden">Events</span>
                <span className="hidden sm:inline">My Registered Events</span> ({activeRegistrations.length})
              </span>
            </button>

            <button
              onClick={() => setActiveTab("trophies")}
              className={`flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl sm:rounded-full px-3.5 sm:px-5 py-2.5 text-xs font-black uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "trophies"
                  ? "bg-gradient-to-r from-[#fbe9d0]/30 via-[#874f41]/40 to-[#e64833]/20 border border-[#fbe9d0]/60 text-[#fbe9d0] shadow-[0_0_18px_rgba(251,233,208,0.25),inset_0_1px_1px_rgba(255,255,255,0.3)] backdrop-blur-xl"
                  : "text-slate-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <Trophy className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400" />
              <span>
                <span className="sm:hidden">Trophies</span>
                <span className="hidden sm:inline">Trophy Cabinet</span> ({trophyRegistrations.length})
              </span>
            </button>

            <button
              onClick={() => setActiveTab("gallery")}
              className={`flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl sm:rounded-full px-3.5 sm:px-5 py-2.5 text-xs font-black uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "gallery"
                  ? "bg-gradient-to-r from-[#e64833]/40 via-[#874f41]/35 to-[#244855]/30 border border-[#e64833]/80 text-[#fbe9d0] shadow-[0_0_18px_rgba(230,72,51,0.35),inset_0_1px_1px_rgba(255,255,255,0.3)] backdrop-blur-xl"
                  : "text-slate-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#e64833]" />
              <span>
                <span className="sm:hidden">Photos</span>
                <span className="hidden sm:inline">My Photos</span>
              </span>
            </button>

            <button
              onClick={() => setActiveTab("refer")}
              className={`flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl sm:rounded-full px-3.5 sm:px-5 py-2.5 text-xs font-black uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "refer"
                  ? "bg-gradient-to-r from-[#244855]/60 via-[#874f41]/35 to-[#244855]/40 border border-[#90aead]/60 text-white shadow-[0_0_18px_rgba(144,174,173,0.25),inset_0_1px_1px_rgba(255,255,255,0.3)] backdrop-blur-xl"
                  : "text-slate-300 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <Gift className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#90aead]" />
              <span>
                <span className="sm:hidden">Refer & Earn</span>
                <span className="hidden sm:inline">Refer & Earn Rewards</span>
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 2: FROSTED GLASS CARDS & PROOFS
      ═══════════════════════════════════════════════════════════════ */}
      <section className="relative w-full py-6 sm:py-12">
        <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
          
          {/* ── TAB 1: MY REGISTERED EVENTS ── */}
          {activeTab === "active" && (
            <div className="space-y-6">
              {activeRegistrations.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[28px] border border-white/15 bg-white/[0.04] p-10 sm:p-16 text-center backdrop-blur-3xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_25px_60px_rgba(0,0,0,0.7)]">
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.08] text-[#e64833] border border-white/10">
                    <Medal className="h-8 w-8" />
                  </span>
                  <h3 className="mt-4 font-display font-black text-lg sm:text-xl uppercase tracking-tight text-white">
                    No active race registrations yet
                  </h3>
                  <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-slate-300 font-medium">
                    Pick your challenge distance, get your official bib, and run at your own pace anywhere in India.
                  </p>
                  <Link className="neon-btn-blue mt-6 inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-xl" href="/events">
                    <span>Explore Open Events</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                activeRegistrations.map((reg) => {
                  const slugLower = (reg.event.slug || "").toLowerCase();
                  const titleLower = (reg.event.title || "").toLowerCase();
                  const isFarmersEvent = slugLower.includes("farmer") || titleLower.includes("farmer");
                  const isKineticEvent = slugLower.includes("kinetic") || titleLower.includes("kinetic");
                  const isIafEvent = !isFarmersEvent && !isKineticEvent && (slugLower.includes("air-force") || slugLower.includes("airforce") || titleLower.includes("air force"));
                  const isCancerEvent = !isFarmersEvent && !isKineticEvent && (slugLower.includes("cancer") || titleLower.includes("cancer"));

                  const isPaid = reg.payment?.status === "PAID" || reg.status === "CONFIRMED";
                  const isProofSubmitted = reg.proofStatus === "SUBMITTED";
                  const isVerified = reg.proofStatus === "APPROVED" || reg.proofUpload?.status === "APPROVED";
                  const isProofRejected = reg.proofStatus === "REJECTED";
                  // Certificates are ready for concluded challenges (IAF and Cancer challenge); Kinetic unlocks only after 21 Dec 6 PM IST + admin release
                  const isCertReady = (((isIafEvent || isCancerEvent) || (isKineticEvent && isKineticAssetsUnlocked())) && isPaid && (isVerified || Boolean(reg.certificate)));
                  const isMedalDispatched = Boolean(reg.medalDelivery && (reg.medalDelivery.status === "DISPATCHED" || reg.medalDelivery.status === "DELIVERED"));
                  const formOpen = proofRegId === reg.id;

                  return (
                    <div
                      key={reg.id}
                      id={`reg-${reg.id}`}
                      className="rounded-3xl sm:rounded-[28px] border border-white/15 bg-[#172c34]/90 overflow-hidden backdrop-blur-3xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.1),0_20px_50px_rgba(0,0,0,0.6)] transition-all duration-300 hover:border-[#e64833]/50"
                    >
                      {/* Event Header */}
                      <div className="p-4 sm:p-6 border-b border-white/10 bg-white/[0.04] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display font-black text-base sm:text-2xl uppercase tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                              {reg.event.title}
                            </h2>
                            <span className="rounded-full bg-[#244855] border border-[#90aead]/40 px-2.5 py-0.5 font-mono text-[0.65rem] sm:text-xs font-bold text-[#fbe9d0] shadow-[0_0_8px_rgba(36,72,85,0.3)]">
                              {reg.distance}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2 sm:gap-3 text-[0.7rem] sm:text-xs text-slate-300 font-medium">
                            <span className="font-mono font-bold text-white">
                              Bib: {reg.bibNumber}
                            </span>
                            <span>·</span>
                            <span>
                              Joined{" "}
                              {new Date(reg.registeredAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                          </div>
                        </div>

                        {/* Payment Status Pill */}
                        <div className="flex items-center gap-2 self-start sm:self-auto">
                          {isPaid ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 px-3 py-1 text-[0.65rem] sm:text-xs font-black uppercase tracking-wider text-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.3)]">
                              <CheckCircle2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                              Paid {reg.payment?.amountInPaise ? formatMoney(reg.payment.amountInPaise) : ""}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-400/50 px-3 py-1 text-[0.65rem] sm:text-xs font-black uppercase tracking-wider text-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.3)]">
                              <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                              Payment Pending
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 4-Step Runner Journey Track (Mobile Ergonomic) */}
                      <div className="p-3.5 sm:p-6 border-b border-white/10 bg-black/20">
                        <p className="text-[0.6rem] sm:text-xs font-black uppercase tracking-wider text-slate-400 mb-2.5 sm:mb-3">
                          Event Progress Pipeline
                        </p>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3.5">
                          {/* Step 1: Registered & Paid */}
                          <div
                            className={`rounded-2xl border p-2.5 sm:p-3.5 backdrop-blur-xl transition-all ${
                              isPaid
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
                                : "border-amber-500/40 bg-amber-500/15 text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
                            }`}
                          >
                            <div className="flex items-center gap-1.5 sm:gap-2">
                              <span
                                className={`flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-lg text-[0.65rem] sm:text-xs font-black ${
                                  isPaid ? "bg-emerald-500 text-slate-950" : "bg-amber-500 text-slate-950"
                                }`}
                              >
                                1
                              </span>
                              <span className="text-[0.65rem] sm:text-xs font-bold uppercase tracking-wider truncate">Registration</span>
                            </div>
                            <p className="mt-1 text-[0.65rem] sm:text-[0.7rem] text-slate-300 font-medium truncate">
                              {isPaid ? "Confirmed & Bib Assigned" : "Payment Required"}
                            </p>
                          </div>

                          {/* Step 2: GPS Proof Submission */}
                          <div
                            className={`rounded-2xl border p-2.5 sm:p-3.5 backdrop-blur-xl transition-all ${
                              isVerified
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
                                : isProofSubmitted
                                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
                                  : isProofRejected
                                    ? "border-red-500/40 bg-red-500/15 text-red-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
                                    : "border-white/10 bg-white/[0.04] text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                            }`}
                          >
                            <div className="flex items-center gap-1.5 sm:gap-2">
                              <span
                                className={`flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-lg text-[0.65rem] sm:text-xs font-black ${
                                  isVerified
                                    ? "bg-emerald-500 text-slate-950"
                                    : isProofSubmitted
                                      ? "bg-amber-500 text-slate-950"
                                      : isProofRejected
                                        ? "bg-red-500 text-white"
                                        : "bg-white/10 text-slate-300"
                                }`}
                              >
                                2
                              </span>
                              <span className="text-[0.65rem] sm:text-xs font-bold uppercase tracking-wider truncate">GPS Run</span>
                            </div>
                            <p className="mt-1 text-[0.65rem] sm:text-[0.7rem] text-slate-300 font-medium truncate">
                              {isVerified
                                ? "Proof Approved"
                                : isProofSubmitted
                                  ? "Under Review"
                                  : isProofRejected
                                    ? "Re-upload Required"
                                    : "Upload Activity"}
                            </p>
                          </div>

                          {/* Step 3: Verified Timing */}
                          <div
                            className={`rounded-2xl border p-2.5 sm:p-3.5 backdrop-blur-xl transition-all ${
                              isVerified
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
                                : "border-white/10 bg-white/[0.04] text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                            }`}
                          >
                            <div className="flex items-center gap-1.5 sm:gap-2">
                              <span
                                className={`flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-lg text-[0.65rem] sm:text-xs font-black ${
                                  isVerified ? "bg-emerald-500 text-slate-950" : "bg-white/10 text-slate-300"
                                }`}
                              >
                                3
                              </span>
                              <span className="text-[0.65rem] sm:text-xs font-bold uppercase tracking-wider truncate">Finish Time</span>
                            </div>
                            <p className="mt-1 text-[0.65rem] sm:text-[0.7rem] font-mono font-bold text-white truncate">
                              {isVerified && reg.finishTimeSeconds
                                ? formatDuration(reg.finishTimeSeconds)
                                : isProofSubmitted
                                ? "Pending Review"
                                : "Pending Finish"}
                            </p>
                          </div>

                          {/* Step 4: Certificate & Rewards */}
                          <div
                            className={`rounded-2xl border p-2.5 sm:p-3.5 backdrop-blur-xl transition-all ${
                              isCertReady
                                ? "border-amber-500/40 bg-amber-500/15 text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]"
                                : "border-white/10 bg-white/[0.04] text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                            }`}
                          >
                            <div className="flex items-center gap-1.5 sm:gap-2">
                              <span
                                className={`flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-lg text-[0.65rem] sm:text-xs font-black ${
                                  isCertReady ? "bg-amber-500 text-slate-950" : "bg-white/10 text-slate-300"
                                }`}
                              >
                                4
                              </span>
                              <span className="text-[0.65rem] sm:text-xs font-bold uppercase tracking-wider truncate">
                                {isFarmersEvent ? "Farmers Day Medal" : isKineticEvent ? (isCertReady ? "E-Certificate" : "Kinetic Medal") : isCancerEvent ? (isCertReady ? "E-Certificate" : "Finisher Medal") : "Rewards Kit"}
                              </span>
                            </div>
                            <p className="mt-1 text-[0.65rem] sm:text-[0.7rem] text-slate-300 font-medium truncate">
                              {isFarmersEvent
                                ? isVerified
                                  ? "Medal Verified"
                                  : "Dispatches Post-Event (30 Dec)"
                                : isKineticEvent
                                ? isCertReady
                                  ? "Certificate & Bib Ready"
                                  : isVerified
                                  ? "Medal Verified"
                                  : "Dispatches Post-Event (20 Dec)"
                                : isCancerEvent
                                ? isCertReady
                                  ? "Certificate Ready"
                                  : isVerified
                                  ? "Official Results Live · Unlocking Soon"
                                  : "Results Live · Unlocking Soon"
                                : isCertReady
                                ? isMedalDispatched
                                  ? "Medal Dispatched"
                                  : "Certificate Ready"
                                : "On Verified Finish"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Dedicated Proof Submitted & Stored Receipt Card (Shown for Submitted, Approved, and Rejected Proofs) */}
                      {(isProofSubmitted || isVerified || isProofRejected) && reg.proofUpload && (
                        <div className="p-3.5 sm:p-5 pb-0 bg-white/[0.02]">
                          <div
                            className={`rounded-2xl border p-4 backdrop-blur-xl ${
                              isVerified
                                ? "border-emerald-500/45 bg-gradient-to-br from-emerald-950/50 via-[#172c34] to-[#14242a] shadow-[0_0_20px_rgba(52,211,153,0.14)]"
                                : isProofRejected
                                ? "border-rose-500/40 bg-gradient-to-br from-rose-950/35 via-[#172c34] to-[#14242a]"
                                : "border-emerald-500/40 bg-gradient-to-br from-emerald-950/40 via-[#172c34] to-[#14242a] shadow-[0_0_20px_rgba(52,211,153,0.12)]"
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-emerald-500/20 pb-3">
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-inner">
                                  <CheckCircle2 className="h-4 w-4" />
                                </span>
                                <div>
                                  <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                                    {isVerified
                                      ? "Verified Activity Proof"
                                      : isProofRejected
                                      ? "Previously Uploaded Activity Proof"
                                      : "Activity Proof Submitted & Saved"}
                                  </h4>
                                  <p className="text-[0.68rem] sm:text-xs text-slate-300">
                                    {reg.proofUpload.submittedAt
                                      ? `Uploaded on ${new Date(reg.proofUpload.submittedAt).toLocaleDateString("en-IN", {
                                          day: "numeric",
                                          month: "short",
                                          year: "numeric",
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })} · Stored safely in audit queue`
                                      : "Stored safely in audit queue"}
                                  </p>
                                </div>
                              </div>
                              {isVerified ? (
                                <span className="self-start sm:self-auto inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-emerald-300">
                                  <ShieldCheck className="h-3 w-3" /> Approved &amp; Verified
                                </span>
                              ) : isProofRejected ? (
                                <span className="self-start sm:self-auto inline-flex items-center gap-1 rounded-full bg-rose-500/20 border border-rose-400/40 px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-rose-300">
                                  <AlertCircle className="h-3 w-3" /> Needs Re-upload
                                </span>
                              ) : (
                                <span className="self-start sm:self-auto inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-amber-300">
                                  <Clock className="h-3 w-3" /> In Arbiter Review Queue
                                </span>
                              )}
                            </div>

                            <div className="mt-3.5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                              {/* Clickable Image Thumbnail with Zoom & Automatic Fallback */}
                              {reg.proofUpload.activityImageUrl && (
                                <button
                                  type="button"
                                  onClick={() => setLightboxImage(reg.proofUpload!.activityImageUrl)}
                                  className="group relative h-24 w-36 sm:h-24 sm:w-36 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-emerald-500/40 bg-black/50 shadow-md transition-all hover:border-emerald-300 text-left"
                                  title="Click to view full screenshot"
                                >
                                  <ResilientProofImage
                                    src={reg.proofUpload.activityImageUrl}
                                    alt="Activity Proof"
                                    loading="lazy"
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                                    fallbackContent={
                                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-900/90 p-2 text-center">
                                        <AlertCircle className="h-4 w-4 text-amber-400" />
                                        <span className="text-[10px] font-semibold leading-tight text-amber-200">
                                          Preview unavailable
                                        </span>
                                      </div>
                                    }
                                  />
                                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2 py-1 flex items-center justify-center text-white text-[0.6rem] font-black uppercase tracking-wider gap-1">
                                    <Eye className="h-3 w-3" /> View Proof
                                  </div>
                                </button>
                              )}

                              <div className="flex-1 space-y-2">
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs">
                                  <span className="text-slate-400">
                                    Tracking App: <strong className="text-white">{reg.proofUpload.sourceApp || "Strava"}</strong>
                                  </span>
                                  {reg.finishTimeSeconds ? (
                                    <span className="text-slate-400">
                                      Logged Time: <strong className="text-emerald-300 font-bold">{formatDuration(reg.finishTimeSeconds)}</strong>
                                    </span>
                                  ) : null}
                                </div>
                                <p className="text-[0.72rem] sm:text-xs text-slate-300 leading-relaxed">
                                  {isVerified
                                    ? "✅ Your GPS activity screenshot has been verified and approved by our audit team."
                                    : isProofRejected
                                    ? "⚠️ Please review the note below and upload a clearer GPS activity screenshot."
                                    : isCancerEvent
                                    ? "✅ You are all set! Your GPS activity screenshot is securely saved and verified. Official Finisher Certificates and 3D Sculpted Medals are being prepared following event conclusion!"
                                    : isKineticEvent
                                    ? "✅ Your GPS activity screenshot is saved and queued for audit. Proof submission closes on 21 Dec at 11:59 AM IST, and the official leaderboard goes live on 21 Dec at 6:00 PM IST!"
                                    : "✅ Your GPS activity screenshot is verified and queued for post-event arbiter review. No further action needed!"}
                                </p>
                                {reg.proofUpload.activityImageUrl && (
                                  <div className="pt-0.5">
                                    <button
                                      type="button"
                                      onClick={() => setLightboxImage(reg.proofUpload!.activityImageUrl)}
                                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-wider text-emerald-200 transition-colors cursor-pointer"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      <span>View Uploaded Proof</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Notice for Rejected / Needs Re-upload Proof */}
                      {isProofRejected && (
                        <div className="p-3.5 sm:p-5 pb-0 bg-white/[0.02]">
                          <div className="rounded-2xl border border-red-500/40 bg-red-950/40 p-4 text-xs text-red-200 backdrop-blur-xl flex items-start gap-3 shadow-[0_0_15px_rgba(239,68,68,0.15)]">
                            <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                              <p className="font-bold text-red-300 text-sm">Action Required: Re-upload GPS Run Proof</p>
                              <p className="text-slate-300">
                                {reg.proofUpload?.reviewerNote || "Your previously uploaded activity screenshot could not be loaded. Please click 'Upload GPS Run Proof' below to upload your screenshot again."}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Notice for Verified Runners awaiting Medal Dispatch */}
                      {isPaid && isVerified && !isMedalDispatched && (
                        <div className="p-3.5 sm:p-5 pb-0 bg-white/[0.02]">
                          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 backdrop-blur-xl flex items-start gap-3 shadow-[0_0_15px_rgba(16,185,129,0.08)]">
                            <Truck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                              <p className="font-bold text-emerald-300 text-xs sm:text-sm">
                                Finisher Medal: Preparing for Dispatch
                              </p>
                              <p className="text-slate-300 text-[0.72rem] sm:text-xs leading-relaxed">
                                {isCancerEvent
                                  ? "Your GPS run activity has been officially verified and approved! Official 3D sculpted finisher medals are being prepared and packaged for doorstep dispatch. Live courier tracking will be delivered directly via Email."
                                  : isKineticEvent
                                  ? "Your activity proof has been officially verified and approved! Finisher medals are being prepared and dispatched in batches. Once handed over to our courier partner, your live tracking link will appear here and be sent to your registered email."
                                  : "Address verification details have been sent to your registered email. Once handed over to our express courier partner, your live tracking link will be delivered directly via Email."}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Action Bar (Mobile Responsive) */}
                      <div className="p-3.5 sm:p-5 bg-white/[0.03] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <Link
                            className="rounded-full border border-white/15 bg-white/[0.06] px-3 sm:px-3.5 py-1.5 sm:py-2 text-[0.7rem] sm:text-xs font-bold text-slate-200 hover:text-white hover:bg-white/15 backdrop-blur-xl transition-all inline-flex items-center gap-1"
                            href={`/events/${reg.event.slug}`}
                          >
                            Details <ExternalLink className="h-3 w-3" />
                          </Link>

                          <Link
                            className="rounded-full border border-white/15 bg-white/[0.06] px-3 sm:px-3.5 py-1.5 sm:py-2 text-[0.7rem] sm:text-xs font-bold text-slate-200 hover:text-white hover:bg-white/15 backdrop-blur-xl transition-all inline-flex items-center gap-1"
                            href={`/leaderboard?event=${reg.event.slug}&distance=${encodeURIComponent(reg.distance)}`}
                          >
                            Leaderboard <Trophy className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-amber-400" />
                          </Link>

                          {/* Concluded IAF, Cancer & unlocked Kinetic challenge participants can download certificate/bib */}
                          {isPaid && (isIafEvent || isCancerEvent || (isKineticEvent && isKineticAssetsUnlocked())) && (isVerified || reg.proofStatus === "APPROVED" || Boolean(reg.certificate)) && (
                            <div className="inline-flex items-center gap-1.5 sm:gap-2">
                              <button
                                onClick={() => handleDownloadBib(reg)}
                                disabled={downloadingBibId === reg.id}
                                className="rounded-full border border-sky-400/50 bg-sky-500/15 hover:bg-sky-500/25 px-3 sm:px-3.5 py-1.5 sm:py-2 text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-sky-300 shadow-sm transition-all inline-flex items-center gap-1 cursor-pointer"
                                title="Download Official Digital Race Bib (HD)"
                              >
                                <Download className="h-3 w-3" />
                                <span>{downloadingBibId === reg.id ? "Bib..." : "Bib"}</span>
                              </button>

                              <button
                                onClick={() => handleDownloadCert(reg)}
                                disabled={downloadingCertId === reg.id}
                                className="rounded-full border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 px-3 sm:px-3.5 py-1.5 sm:py-2 text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-amber-300 shadow-sm transition-all inline-flex items-center gap-1 cursor-pointer"
                                title="Download Official Finisher Certificate (HD)"
                              >
                                <Download className="h-3 w-3" />
                                <span>{downloadingCertId === reg.id ? "Cert..." : "Certificate"}</span>
                              </button>

                              <Link
                                href={`/certificates/${reg.certificate?.certificateNumber || (isKineticEvent ? `CERT-KRUN-${(reg.bibNumber || "").replace(/^KRUN-?/i, "").replace(/\D/g, "") || reg.bibNumber}` : isCancerEvent ? `CERT-NCAD-${(reg.bibNumber || "").replace(/^NCAD-?/i, "").replace(/\D/g, "") || reg.bibNumber}` : `CERT-IAF26-${(reg.bibNumber || "").replace(/\D/g, "") || reg.bibNumber}`)}`}
                                className="rounded-full border border-purple-400/50 bg-purple-500/15 hover:bg-purple-500/25 px-3 sm:px-3.5 py-1.5 sm:py-2 text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-purple-300 shadow-sm transition-all inline-flex items-center gap-1 cursor-pointer"
                                title="Preview Official Certificate on-screen"
                              >
                                <Eye className="h-3 w-3" />
                                <span>Preview</span>
                              </Link>
                            </div>
                          )}

                          {reg.medalDelivery?.trackingNumber && (
                            <a
                              href={
                                reg.medalDelivery.trackingUrl && !reg.medalDelivery.trackingUrl.includes("track.dtdc.com")
                                  ? reg.medalDelivery.trackingUrl
                                  : (reg.medalDelivery.courier?.toLowerCase().includes("dtdc")
                                    ? `https://trackcourier.io/track/dtdc/${encodeURIComponent(reg.medalDelivery.trackingNumber)}`
                                    : (reg.medalDelivery.courier?.toLowerCase().includes("post")
                                      ? "https://www.indiapost.gov.in"
                                      : `https://www.delhivery.com/track/package/${encodeURIComponent(reg.medalDelivery.trackingNumber)}`))
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-1.5 text-[0.7rem] font-bold text-amber-300 backdrop-blur-xl transition-all shadow-sm group/track"
                              title={`Track on ${reg.medalDelivery.courier || "Courier Partner"}`}
                            >
                              <Truck className="h-3.5 w-3.5 text-amber-400 group-hover/track:scale-110 transition-transform" />
                              <span className="font-mono font-bold text-white">{reg.medalDelivery.trackingNumber}</span>
                              <span className="rounded bg-black/40 px-1.5 py-0.5 text-[0.6rem] font-black uppercase tracking-wider text-amber-300">
                                {reg.medalDelivery.courier || "Track"}
                              </span>
                              <ExternalLink className="h-3 w-3 text-amber-300" />
                            </a>
                          )}
                        </div>

                        {/* Primary Action */}
                        <div className="w-full sm:w-auto">
                          {!isPaid ? (
                            <Link className="neon-btn-blue w-full sm:w-auto justify-center rounded-full px-5 py-2.5 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg inline-flex items-center gap-1" href="/register">
                              <span>Complete Payment</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          ) : isVerified ? (
                            <span className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-4 py-2 text-xs font-black uppercase tracking-wider text-emerald-300 backdrop-blur-xl shadow-sm">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Verified Finisher {reg.finishTimeSeconds ? `· ${formatDuration(reg.finishTimeSeconds)}` : ""}
                            </span>
                          ) : isProofSubmitted ? (
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                              <span className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-4 py-2 text-xs font-black uppercase tracking-wider text-emerald-300 backdrop-blur-xl shadow-sm">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Proof Submitted
                              </span>
                              {canUpload(reg) && (
                                <button
                                  onClick={() => {
                                    const opening = !formOpen;
                                    setProofRegId(opening ? reg.id : null);
                                    setProofMessage(null);
                                    setProofError(null);
                                    if (opening) {
                                      setProofUrl("");
                                      setProofFileName(null);
                                      setSourceApp(reg.proofUpload?.sourceApp || "Strava");
                                      if (reg.finishTimeSeconds && reg.finishTimeSeconds > 0) {
                                        const h = Math.floor(reg.finishTimeSeconds / 3600);
                                        const m = Math.floor((reg.finishTimeSeconds % 3600) / 60);
                                        const s = reg.finishTimeSeconds % 60;
                                        setFinishHours(h > 0 ? String(h).padStart(2, "0") : "");
                                        setFinishMinutes(String(m).padStart(2, "0"));
                                        setFinishSeconds(String(s).padStart(2, "0"));
                                      } else {
                                        setFinishHours("");
                                        setFinishMinutes("");
                                        setFinishSeconds("");
                                      }
                                    }
                                  }}
                                  className="rounded-full border border-white/20 bg-white/[0.08] hover:bg-white/15 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white transition-all cursor-pointer flex items-center gap-1"
                                  type="button"
                                  title="Update or replace GPS activity proof"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                  {formOpen ? "Close" : "Update Proof"}
                                </button>
                              )}
                            </div>
                          ) : canUpload(reg) ? (
                            <button
                              onClick={() => {
                                setProofRegId(formOpen ? null : reg.id);
                                setProofMessage(null);
                                setProofError(null);
                              }}
                              className={`w-full sm:w-auto justify-center rounded-full px-5 py-2.5 text-xs font-black uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-lg ${
                                formOpen
                                  ? "border border-white/20 bg-white/15 text-white backdrop-blur-xl"
                                  : "neon-btn-blue text-[#fbe9d0]"
                              }`}
                              type="button"
                            >
                              <UploadCloud className="h-4 w-4" />
                              {formOpen ? "Close Uploader" : "Upload GPS Run Proof"}
                            </button>
                          ) : isCancerEvent || isKineticEvent ? (
                            <span className="inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-black uppercase tracking-wider text-amber-300 backdrop-blur-xl">
                              {isKineticEvent ? "Submissions Closed · Window Ended" : "Submissions Closed · Event Concluded"}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* GPS Proof Submission Drawer */}
                      {formOpen && canUpload(reg) && (
                        <form
                          className="border-t border-white/15 bg-[#14242a]/90 p-5 sm:p-7 backdrop-blur-2xl"
                          onSubmit={submitProof}
                          noValidate
                        >
                          <div className="space-y-4 max-w-2xl">
                            <div className="flex items-center justify-between">
                              <h3 className="text-sm sm:text-base font-black uppercase tracking-tight text-white flex items-center gap-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                                <UploadCloud className="h-4 w-4 text-[#e64833]" />
                                {isProofSubmitted ? "Update / Replace GPS Proof" : `Submit GPS Proof for ${reg.event.title} (${reg.distance})`}
                              </h3>
                              <button
                                type="button"
                                onClick={() => setProofRegId(null)}
                                className="text-slate-400 hover:text-white cursor-pointer"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>

                            <div className="rounded-2xl border border-sky-400/30 bg-sky-500/10 p-2.5 text-[0.72rem] text-sky-200">
                              💡 <strong>Tip for mobile runners:</strong> Take a screenshot of your Strava, Nike, or Garmin run summary. Screenshots upload instantly in HD!
                              {isKineticEvent && (
                                <span className="mt-1 block text-amber-200 font-semibold">
                                  ⏰ Last submission window: 21 Dec 2026, 11:59 AM IST · Leaderboard goes live: 21 Dec, 6:00 PM IST.
                                </span>
                              )}
                            </div>

                            {proofError && (
                              <div className="rounded-2xl border border-rose-500/40 bg-rose-500/20 p-3.5 text-xs font-bold text-rose-200 backdrop-blur-xl">
                                {proofError}
                              </div>
                            )}

                            {reg.proofUpload?.activityImageUrl && !proofUrl && (
                              <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-3 flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => setLightboxImage(reg.proofUpload!.activityImageUrl)}
                                  className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-black/50 cursor-pointer"
                                >
                                  <ResilientProofImage
                                    src={reg.proofUpload.activityImageUrl}
                                    alt="Currently uploaded proof"
                                    className="h-full w-full object-cover"
                                    fallbackContent={
                                      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 p-1 text-center">
                                        <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
                                        <span className="mt-0.5 text-[9px] font-semibold leading-tight text-amber-200">
                                          Re-upload needed
                                        </span>
                                      </div>
                                    }
                                  />
                                </button>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold text-white">Currently Uploaded Proof</p>
                                  <p className="text-[0.7rem] text-slate-300">
                                    Choose a new screenshot below only if you want to replace this proof.
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setLightboxImage(reg.proofUpload!.activityImageUrl)}
                                    className="mt-1 inline-flex items-center gap-1 text-[0.7rem] font-bold text-emerald-300 hover:underline cursor-pointer"
                                  >
                                    <Eye className="h-3 w-3" /> View Current Proof
                                  </button>
                                </div>
                              </div>
                            )}

                            <label className="block">
                              <span className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                                Activity Screenshot (Strava / Nike / Garmin / Apple)
                              </span>
                              <input
                                accept="image/jpeg,image/png,image/webp,image/*"
                                className="w-full rounded-2xl border border-white/15 bg-white/[0.06] p-3 text-xs text-white file:mr-3 file:rounded-xl file:border-0 file:bg-[#e64833] file:px-3 file:py-1.5 file:text-xs file:font-black file:text-[#fbe9d0] cursor-pointer backdrop-blur-xl"
                                disabled={proofBusy}
                                onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
                                type="file"
                              />
                              {proofFileName && (
                                <p className="mt-1.5 text-xs font-bold text-[#e64833]">Ready: {proofFileName}</p>
                              )}
                            </label>

                            {proofUrl && (
                              <div className="overflow-hidden rounded-2xl border border-white/20 bg-slate-900/80 max-w-sm backdrop-blur-xl">
                                <ResilientProofImage
                                  alt="Selected screenshot preview"
                                  className="max-h-48 w-full object-contain"
                                  src={proofUrl}
                                />
                              </div>
                            )}

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <label className="block">
                                <span className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                                  Tracking App
                                </span>
                                <select
                                  className="h-10 w-full rounded-2xl border border-white/15 bg-slate-900/90 px-3 text-xs font-bold text-white focus:border-[#e64833] focus:outline-none backdrop-blur-xl"
                                  onChange={(e) => setSourceApp(e.target.value)}
                                  required
                                  value={sourceApp}
                                >
                                  {SOURCE_APPS.map((a) => (
                                    <option key={a} value={a}>
                                      {a}
                                    </option>
                                  ))}
                                </select>
                              </label>

                              <div>
                                <span className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5 flex items-center justify-between">
                                  <span>Finish Time <span className="text-[#ff4b26] font-bold">*</span></span>
                                  <span className="text-[0.68rem] text-slate-400 font-normal">From screenshot</span>
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    ref={hoursInputRef}
                                    aria-label="Hours"
                                    className="h-10 w-16 rounded-xl border border-white/15 bg-white/[0.06] text-center font-mono text-xs font-bold text-white focus:border-[#e64833] focus:outline-none backdrop-blur-xl"
                                    max={23}
                                    min={0}
                                    onPaste={handleTimePaste}
                                    onChange={(e) => {
                                      const val = e.target.value.slice(0, 2);
                                      setFinishHours(val);
                                      if (val.length === 2 && minutesInputRef.current) {
                                        minutesInputRef.current.focus();
                                      }
                                    }}
                                    placeholder="HH"
                                    type="number"
                                    value={finishHours}
                                  />
                                  <span className="font-mono text-sm text-slate-400">:</span>
                                  <input
                                    ref={minutesInputRef}
                                    aria-label="Minutes"
                                    className="h-10 w-16 rounded-xl border border-white/15 bg-white/[0.06] text-center font-mono text-xs font-bold text-white focus:border-[#e64833] focus:outline-none backdrop-blur-xl"
                                    max={59}
                                    min={0}
                                    onPaste={handleTimePaste}
                                    onChange={(e) => {
                                      const val = e.target.value.slice(0, 2);
                                      setFinishMinutes(val);
                                      if (val.length === 2 && secondsInputRef.current) {
                                        secondsInputRef.current.focus();
                                      }
                                    }}
                                    placeholder="MM"
                                    type="number"
                                    value={finishMinutes}
                                  />
                                  <span className="font-mono text-sm text-slate-400">:</span>
                                  <input
                                    ref={secondsInputRef}
                                    aria-label="Seconds"
                                    className="h-10 w-16 rounded-xl border border-white/15 bg-white/[0.06] text-center font-mono text-xs font-bold text-white focus:border-[#e64833] focus:outline-none backdrop-blur-xl"
                                    max={59}
                                    min={0}
                                    onPaste={handleTimePaste}
                                    onChange={(e) => {
                                      setFinishSeconds(e.target.value.slice(0, 2));
                                    }}
                                    placeholder="SS"
                                    type="number"
                                    value={finishSeconds}
                                  />
                                </div>
                              </div>
                            </div>

                            {formattedTimePreview && (
                              <p className="text-xs text-[#e64833] font-bold drop-shadow-[0_0_8px_rgba(230,72,51,0.5)]">
                                ⏱ Entered Time: {formattedTimePreview.label} ({formattedTimePreview.digital})
                              </p>
                            )}

                            <div className="flex items-center gap-2.5 pt-2">
                              <button
                                className="neon-btn-blue rounded-full px-6 py-2.5 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg cursor-pointer disabled:opacity-50"
                                disabled={proofBusy}
                                type="submit"
                              >
                                {proofBusy ? "Submitting..." : "Submit Proof"}
                              </button>
                              <button
                                className="rounded-full border border-white/20 bg-white/[0.08] px-4 py-2.5 text-xs font-bold text-slate-300 hover:text-white backdrop-blur-xl cursor-pointer"
                                onClick={() => {
                                  setProofRegId(null);
                                  setProofUrl("");
                                  setProofFileName(null);
                                  setProofError(null);
                                }}
                                type="button"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ── TAB 2: TROPHY CABINET & CERTIFICATES (MOBILE OPTIMIZED) ── */}
          {activeTab === "trophies" && (
            <div className="space-y-4 sm:space-y-6">
              {trophyRegistrations.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl sm:rounded-[28px] border border-amber-400/30 bg-amber-500/10 p-8 sm:p-16 text-center backdrop-blur-3xl shadow-[0_0_30px_rgba(251,191,36,0.15)]">
                  <span className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300 text-2xl sm:text-3xl shadow-[0_0_20px_rgba(251,191,36,0.4)]">
                    🏆
                  </span>
                  <h3 className="mt-4 font-display font-black text-base sm:text-xl uppercase tracking-tight text-white">
                    Trophy Cabinet is currently empty
                  </h3>
                  <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-slate-300 font-medium">
                    Complete any virtual race and upload your GPS activity to unlock your official e-certificate and medal delivery tracking!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:gap-5 sm:grid-cols-2">
                  {trophyRegistrations.map((reg) => {
                    const slugLower = (reg.event.slug || "").toLowerCase();
                    const titleLower = (reg.event.title || "").toLowerCase();
                    const isIaf = slugLower.includes("air-force") || slugLower.includes("airforce") || titleLower.includes("air force");
                    const isCancerEvent = slugLower.includes("cancer") || titleLower.includes("cancer");
                    const isKineticEvent = slugLower.includes("kinetic") || titleLower.includes("kinetic");

                    const isPaid =
                      reg.status === "CONFIRMED" ||
                      reg.status === "COMPLETED" ||
                      reg.payment?.status === "PAID";
                    const cleanDigits = reg.bibNumber.replace(/\D/g, "");
                    const displayBibNum =
                      cleanDigits === "10001" || cleanDigits === "1"
                        ? "0001"
                        : cleanDigits.length > 4 && cleanDigits.startsWith("10")
                        ? cleanDigits.slice(-4)
                        : reg.bibNumber;

                    return (
                    <div
                      key={reg.id}
                      className="rounded-3xl sm:rounded-[28px] border border-amber-400/35 bg-gradient-to-b from-amber-500/15 via-[#172c34]/70 to-[#14242a] p-4.5 sm:p-6 backdrop-blur-3xl shadow-[inset_0_1px_1px_rgba(251,191,36,0.3),0_20px_50px_rgba(0,0,0,0.7)] flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="rounded-full bg-amber-500/25 border border-amber-400/50 px-2.5 sm:px-3 py-0.5 text-[0.6rem] sm:text-[0.65rem] font-black uppercase tracking-wider text-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.3)]">
                            Official Finisher 🥇
                          </span>
                          <span className="font-mono text-xs text-slate-300 font-bold">Bib: {reg.bibNumber}</span>
                        </div>

                        <h3 className="mt-2.5 sm:mt-3 font-display font-black text-lg sm:text-xl uppercase tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">{reg.event.title}</h3>
                        <p className="text-xs text-[#fbe9d0] font-bold mt-0.5">{reg.distance} Category</p>

                        {reg.finishTimeSeconds && (
                          <p className="mt-2 text-xs text-slate-300 font-medium">
                            Official Finish Time:{" "}
                            <strong className="text-white font-mono font-black">
                              {formatDuration(reg.finishTimeSeconds)}
                            </strong>
                          </p>
                        )}

                        {/* Medal Delivery Info */}
                        <div className="mt-3.5 sm:mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs backdrop-blur-xl">
                          <p className="font-bold text-white flex items-center gap-1.5">
                            <Medal className="h-3.5 w-3.5 text-emerald-400 shrink-0" /> Medal Status:{" "}
                            <span className="text-emerald-300 font-black uppercase">
                              {reg.medalDelivery?.status === "DELIVERED"
                                ? "Delivered"
                                : reg.medalDelivery?.status === "DISPATCHED"
                                ? "On The Way"
                                : isCancerEvent || isKineticEvent
                                ? "Preparing for Dispatch"
                                : "Dispatch Soon"}
                            </span>
                          </p>
                            {reg.medalDelivery?.trackingNumber ? (
                              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/20 pt-2.5">
                                <div>
                                  <p className="text-[0.65rem] uppercase tracking-wider text-slate-300 font-bold">
                                    Courier: <span className="text-white font-mono font-black">{reg.medalDelivery.courier || "Delhivery"}</span>
                                  </p>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <p className="font-mono text-xs font-black text-white tracking-wide">
                                      AWB: {reg.medalDelivery.trackingNumber}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyAwb(reg.medalDelivery?.trackingNumber || "", reg.id)}
                                      className="inline-flex items-center gap-1 rounded bg-white/10 hover:bg-white/20 px-1.5 py-0.5 text-[0.65rem] font-bold text-slate-300 hover:text-white transition-all cursor-pointer"
                                      title="Copy Tracking ID"
                                    >
                                      {copiedAwbId === reg.id ? (
                                        <>
                                          <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" />
                                          <span className="text-emerald-400 text-[0.6rem]">Copied!</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="h-2.5 w-2.5" />
                                          <span className="text-[0.6rem]">Copy</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </div>
                                <a
                                  href={
                                    reg.medalDelivery.trackingUrl && !reg.medalDelivery.trackingUrl.includes("track.dtdc.com")
                                      ? reg.medalDelivery.trackingUrl
                                      : (reg.medalDelivery.courier?.toLowerCase().includes("dtdc")
                                        ? `https://trackcourier.io/track/dtdc/${encodeURIComponent(reg.medalDelivery.trackingNumber)}`
                                        : (reg.medalDelivery.courier?.toLowerCase().includes("post")
                                          ? "https://www.indiapost.gov.in"
                                          : `https://www.delhivery.com/track/package/${encodeURIComponent(reg.medalDelivery.trackingNumber)}`))
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 px-3.5 py-1.5 text-xs font-black uppercase tracking-wider text-slate-950 transition-all shadow-md active:scale-95 cursor-pointer"
                                >
                                  <Truck className="h-3.5 w-3.5" />
                                  <span>Track Live</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            ) : isCancerEvent ? (
                              <p className="mt-1.5 text-slate-300 text-[0.72rem] leading-relaxed">
                                🎗️ Official 3D die-cast medal is being packed and prepared for courier dispatch. Live tracking will be sent directly to your registered email.
                              </p>
                            ) : isKineticEvent ? (
                              <p className="mt-1.5 text-slate-300 text-[0.72rem] leading-relaxed">
                                🏅 Your finisher medal is being prepared and dispatched in batches. Once shipped, your live tracking link will appear here and be sent to your registered email.
                              </p>
                            ) : (
                              <p className="mt-1.5 text-slate-300 text-[0.72rem] leading-relaxed">
                                ✉️ Address verification email has been sent to your inbox. Once dispatched, your live tracking link will be shared directly via Email.
                              </p>
                            )}
                          </div>
                      </div>

                      {(isIaf || isCancerEvent || (isKineticEvent && isKineticAssetsUnlocked())) && (
                        <div className="mt-5 sm:mt-6 pt-3.5 sm:pt-4 border-t border-white/10 flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleDownloadCert(reg)}
                            disabled={downloadingCertId === reg.id}
                            className="flex-1 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 h-10 text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-slate-950 shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all disabled:opacity-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{downloadingCertId === reg.id ? "Generating Certificate..." : "Download Certificate (HD)"}</span>
                          </button>

                          {(reg.certificate?.certificateNumber || isCancerEvent || isKineticEvent) && (
                            <>
                              <Link
                                href={`/certificates/${reg.certificate?.certificateNumber || (isKineticEvent ? `CERT-KRUN-${(reg.bibNumber || "").replace(/^KRUN-?/i, "").replace(/\D/g, "") || reg.bibNumber}` : isCancerEvent ? `CERT-NCAD-${(reg.bibNumber || "").replace(/^NCAD-?/i, "").replace(/\D/g, "") || reg.bibNumber}` : `CERT-IAF26-${(reg.bibNumber || "").replace(/\D/g, "") || reg.bibNumber}`)}`}
                                className="rounded-full border border-purple-400/50 bg-purple-500/20 hover:bg-purple-500/30 px-3.5 h-10 text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-purple-200 shadow-md flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                                title="Preview Official Certificate on-screen"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Preview</span>
                              </Link>

                              <Link
                                href={`/certificates/${reg.certificate?.certificateNumber || (isKineticEvent ? `CERT-KRUN-${(reg.bibNumber || "").replace(/^KRUN-?/i, "").replace(/\D/g, "") || reg.bibNumber}` : isCancerEvent ? `CERT-NCAD-${(reg.bibNumber || "").replace(/^NCAD-?/i, "").replace(/\D/g, "") || reg.bibNumber}` : `CERT-IAF26-${(reg.bibNumber || "").replace(/\D/g, "") || reg.bibNumber}`)}`}
                                className="rounded-full bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888] hover:opacity-90 px-3.5 h-10 text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-white shadow-md shadow-pink-500/20 flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                                title="Share Instagram & WhatsApp 9:16 Story"
                              >
                                <Smartphone className="h-3.5 w-3.5" />
                                <span>Story (9:16)</span>
                              </Link>
                            </>
                          )}

                          <button
                            onClick={() => handleDownloadBib(reg)}
                            disabled={downloadingBibId === reg.id}
                            className="flex-1 rounded-full bg-gradient-to-r from-[#e64833] to-amber-500 hover:from-[#d13a27] hover:to-amber-400 h-10 text-[0.7rem] sm:text-xs font-black uppercase tracking-wider text-white shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all disabled:opacity-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{downloadingBibId === reg.id ? "Generating Bib..." : "Download Bib (HD)"}</span>
                          </button>
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── TAB 3: REFER & EARN REWARDS (MOBILE OPTIMIZED) ── */}
          {activeTab === "gallery" && (
            <MyGalleryPanel
              defaultRegistrationId={
                (dbUser?.registrations ?? []).find((r) => isEligible(r))?.id ??
                dbUser?.registrations?.[0]?.id ??
                null
              }
            />
          )}

          {activeTab === "refer" && (
            <div className="rounded-3xl sm:rounded-[28px] border border-[#90aead]/35 bg-gradient-to-b from-[#244855]/30 via-[#172c34]/60 to-[#14242a] p-4.5 sm:p-10 backdrop-blur-3xl shadow-[inset_0_1px_1px_rgba(144,174,173,0.3),0_25px_60px_rgba(0,0,0,0.7)] max-w-3xl">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#244855] border border-[#90aead]/40 px-3 py-0.5 sm:py-1 text-[0.65rem] sm:text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-[0_0_10px_rgba(36,72,85,0.3)]">
                  <Gift className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> Referral Program
                </span>
                <h2 className="mt-2.5 sm:mt-3 font-display font-black text-xl sm:text-3xl uppercase tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                  Invite Friends, Earn Free Race Entries
                </h2>
                <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed font-medium">
                  Share your unique runner link with running clubs, friends, and family. Get rewarded for every friend who joins any RunnerUp event!
                </p>

                {/* Referral Link Box */}
                <div className="mt-4 sm:mt-6 rounded-2xl border border-white/15 bg-white/[0.05] p-3 sm:p-4 backdrop-blur-xl">
                  <p className="text-[0.6rem] sm:text-[0.65rem] font-bold uppercase tracking-wider text-slate-400 mb-1.5 sm:mb-2">
                    Your Unique Runner Link
                  </p>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={`https://runnerup.in/register?ref=${dbUser?.referralCode || user?.id?.slice(-6) || "runnerup"}`}
                      className="h-10 w-full rounded-xl border border-white/15 bg-slate-900/90 px-3 font-mono text-[0.7rem] sm:text-xs text-white focus:outline-none backdrop-blur-xl"
                    />
                    <button
                      onClick={handleCopyReferral}
                      className="neon-btn-blue h-10 rounded-xl px-5 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shrink-0 cursor-pointer flex items-center justify-center gap-1.5 shadow-md"
                      type="button"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedCode ? "Copied!" : "Copy Link"}
                    </button>
                  </div>
                </div>

                <div className="mt-4 sm:mt-6 grid grid-cols-1 gap-2.5 sm:gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 sm:p-4 backdrop-blur-xl">
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">1. Share Your Link</h4>
                    <p className="mt-1 text-[0.65rem] sm:text-[0.7rem] text-slate-400 font-medium">
                      Send your link on WhatsApp, Strava, or Instagram runner groups.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 sm:p-4 backdrop-blur-xl">
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">2. Earn Free Kit & Discounts</h4>
                    <p className="mt-1 text-[0.65rem] sm:text-[0.7rem] text-slate-400 font-medium">
                      Get coupon codes applied automatically to future race registrations.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 3: ATHLETE DESK & SUPPORT (MOBILE OPTIMIZED FROSTED GLASS)
      ═══════════════════════════════════════════════════════════════ */}
      <section className="relative w-full py-6 sm:py-14">
        <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
          <div className="rounded-3xl sm:rounded-[28px] border border-[#90aead]/20 bg-[#172c34]/90 p-5 sm:p-10 backdrop-blur-3xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.1),0_25px_60px_rgba(0,0,0,0.6)] flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6">
            <div className="max-w-xl text-center md:text-left">
              <span className="rounded-full bg-[#e64833]/20 border border-[#e64833]/40 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[0.65rem] sm:text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-[0_0_8px_rgba(230,72,51,0.25)]">
                Official Athlete Desk
              </span>
              <h3 className="mt-2 sm:mt-3 font-display font-black text-lg sm:text-2xl uppercase tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                Need Help With GPS Proof or Strava Sync?
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 font-medium">
                Our verification team reviews runs within 24 hours. Contact our official WhatsApp runner support desk anytime.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 w-full md:w-auto">
              <a
                href="https://wa.me/918287831071"
                target="_blank"
                rel="noopener noreferrer"
                className="neon-btn-blue justify-center rounded-full px-5 sm:px-6 py-2.5 sm:py-3 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-lg flex items-center gap-2"
              >
                <span>WhatsApp Runner Desk</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/leaderboard"
                className="justify-center rounded-full border border-[#90aead]/30 bg-[#244855]/50 px-5 sm:px-6 py-2.5 sm:py-3 text-xs font-black uppercase tracking-wider text-[#fbe9d0] backdrop-blur-xl hover:bg-[#244855] transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] flex items-center"
              >
                View National Leaderboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          POPUP MODAL 1: INSTANT SUBMISSION SUCCESS CONFIRMATION
      ═══════════════════════════════════════════════════════════════ */}
      {proofSuccessModal?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg overflow-hidden rounded-[28px] border border-emerald-500/50 bg-[#172c34] p-6 sm:p-8 text-white shadow-[0_0_50px_rgba(52,211,153,0.3),0_25px_60px_rgba(0,0,0,0.9)]">
            {/* Top ambient highlight strip */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400" />

            {/* Close Button */}
            <button
              onClick={() => setProofSuccessModal(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors cursor-pointer p-1"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Celebratory Icon */}
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 shadow-[0_0_25px_rgba(52,211,153,0.5)]">
              <CheckCircle2 className="h-9 w-9 stroke-[2.5]" />
            </div>

            {/* Title & Event */}
            <div className="text-center mt-4">
              <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-0.5 text-[0.65rem] font-black uppercase tracking-wider text-emerald-300">
                Submission Confirmed 🎉
              </span>
              <h3 className="mt-2 font-display text-xl sm:text-2xl font-black uppercase tracking-tight text-white">
                GPS Proof Uploaded Successfully!
              </h3>
              <p className="mt-1 text-xs text-slate-300 font-medium">
                {proofSuccessModal.eventTitle} ({proofSuccessModal.distance})
              </p>
            </div>

            {/* Uploaded Screenshot Preview */}
            {proofSuccessModal.imageUrl && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setLightboxImage(proofSuccessModal.imageUrl!)}
                  className="group relative w-full overflow-hidden rounded-2xl border border-emerald-400/35 bg-black/50 cursor-pointer"
                  title="Tap to view full screenshot"
                >
                  <ResilientProofImage
                    src={proofSuccessModal.imageUrl}
                    alt="Uploaded Activity Proof"
                    loading="eager"
                    className="max-h-44 w-full object-contain mx-auto"
                  />
                  <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/75 border border-white/20 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-white">
                    <Eye className="h-3 w-3" /> Tap to Enlarge
                  </span>
                </button>
              </div>
            )}

            {/* Summary Receipt Box */}
            <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs border-b border-white/10 pb-2.5">
                <span className="text-slate-400">Race Bib</span>
                <span className="font-mono font-bold text-white text-sm">#{proofSuccessModal.bibNumber}</span>
              </div>

              <div className="flex items-center justify-between text-xs border-b border-white/10 pb-2.5">
                <span className="text-slate-400">Recorded Finish Time</span>
                <span className="font-mono font-bold text-emerald-300 text-sm">{proofSuccessModal.finishTime}</span>
              </div>

              <div className="flex items-center justify-between text-xs border-b border-white/10 pb-2.5">
                <span className="text-slate-400">Source App</span>
                <span className="font-bold text-white">{proofSuccessModal.sourceApp}</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Audit Status</span>
                <span className="font-bold text-emerald-300">Audited &amp; Confirmed</span>
              </div>
            </div>

            {/* Reassurance Message */}
            <div className="mt-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-[0.72rem] sm:text-xs text-slate-300 leading-relaxed flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>
                {proofSuccessModal.eventTitle.toLowerCase().includes("kinetic")
                  ? "Your activity screenshot is securely saved in our database. Last proof submission window is 21 Dec at 11:59 AM IST, and the official leaderboard goes live on 21 Dec at 6:00 PM IST!"
                  : "Your activity screenshot is securely saved and verified in our database. Finisher medals are being prepared for doorstep courier dispatch!"}
              </p>
            </div>

            {/* Primary Dismiss Button */}
            <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setProofSuccessModal(null);
                  setActiveTab("gallery");
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 py-3 text-xs font-black uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/25 transition cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                Share a Medal / Run Photo
              </button>
              <button
                onClick={() => setProofSuccessModal(null)}
                className="neon-btn-blue w-full justify-center rounded-full py-3 text-xs font-black uppercase tracking-wider text-[#fbe9d0] shadow-xl cursor-pointer"
              >
                Got It! View On Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          POPUP MODAL 2: LIGHTBOX ZOOM FOR PROOF SCREENSHOT
      ═══════════════════════════════════════════════════════════════ */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-lg overflow-hidden rounded-2xl border border-white/20 bg-slate-950 p-3 shadow-2xl cursor-default"
          >
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Uploaded Activity Proof
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={optimizeCloudinaryUrl(lightboxImage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[0.68rem] font-bold text-slate-200 hover:bg-white/20"
                >
                  Open Original <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="rounded-full bg-white/10 p-1.5 text-white hover:bg-white/20 transition-colors cursor-pointer"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-center bg-black/40 rounded-xl overflow-hidden min-h-[200px]">
              <ResilientProofImage
                src={lightboxImage}
                alt="Activity Proof"
                loading="eager"
                className="max-h-[78vh] w-auto object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
