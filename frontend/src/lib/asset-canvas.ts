/**
 * Client-Side Canvas Renderer for Official IAF Challenge Bib & Certificate.
 * 
 * 100% Zero Backend / Cloud resource utilization.
 * Runs instantly in the user's browser in <10ms using cached static clean bases.
 */

export type BibRenderData = {
  runnerName: string;
  distance: string;
  positionStr: string;
  category?: string;
  isCancerEvent?: boolean;
  isKineticEvent?: boolean;
};

export type CertRenderData = {
  runnerName: string;
  distance: string;
  dateStr?: string;
  category?: string;
  officialTime?: string;
  finishTimeStr?: string;
  finishTimeSeconds?: number | null;
  isCancerEvent?: boolean;
  isKineticEvent?: boolean;
  isAdminDemo?: boolean;
  certificateNumber?: string;
};

export type StoryRenderData = {
  runnerName: string;
  distance: string;
  paceStr?: string;
  timeStr?: string;
  tierName?: "SPEEDSTER" | "PACER" | "LEGEND" | "CHAMPION" | "FINISHER";
  bibNumber?: string;
  medalSide?: "front" | "back";
  isKineticEvent?: boolean;
  isCancerEvent?: boolean;
  isIafEvent?: boolean;
  eventName?: string;
  storyMode?: "finisher" | "pledge"; // "finisher" = post-race achievement flex; "pledge" = pre-race commitment / I'm In
  isPaid?: boolean; // true = Paid ₹499 Finisher Kit; false = Unpaid Challenger (upsell mode)
};

/**
 * Format runner name for Cancer certificate:
 * Cleanly strips administrative suffixes and normalizes spacing while preserving
 * the full actual registered name. Responsive font scaling ensures it never clips.
 */
export function formatCertificateRunnerName(fullName: string): string {
  if (!fullName) return "Runner";
  const cleaned = fullName
    .replace(/\((?:admin|runner|athlete|tester)\)/gi, "")
    .trim()
    .replace(/\s+/g, " ");
  return toTitleCase(cleaned);
}

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

let fontLoadPromise: Promise<void> | null = null;

export async function ensureCanvasFonts(): Promise<void> {
  if (typeof window === "undefined" || !("fonts" in document)) return;

  if (!fontLoadPromise) {
    fontLoadPromise = (async () => {
      try {
        const alexBrush = new FontFace("AlexBrush", "url(/fonts/AlexBrush-Regular.ttf)");
        const arialBlack = new FontFace("OfficialArialBlack", "url(/fonts/ArialBlack.ttf)", {
          weight: "900",
          style: "normal",
        });
        const timesBold = new FontFace("OfficialTimesBold", "url(/fonts/TimesBold.ttf)", {
          weight: "700",
          style: "normal",
        });
        const timesBoldItalic = new FontFace("OfficialTimesBoldItalic", "url(/fonts/TimesBold.ttf)", {
          weight: "700",
          style: "normal",
        });

        const results = await Promise.allSettled([
          alexBrush.load(),
          arialBlack.load(),
          timesBold.load(),
          timesBoldItalic.load(),
        ]);

        results.forEach((res) => {
          if (res.status === "fulfilled") {
            document.fonts.add(res.value);
          }
        });

        await document.fonts.ready;
      } catch (e) {
        console.warn("Could not load custom web fonts, falling back to system fonts", e);
      }
    })();
  }

  await fontLoadPromise;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error(`Failed to load base image: ${src}`));
    img.src = src;
  });
}

/**
 * Render Official Bib onto HTML5 Canvas
 */
export async function renderBibCanvas(data: BibRenderData): Promise<HTMLCanvasElement> {
  await ensureCanvasFonts();

  if (
    data.isKineticEvent ||
    (data.positionStr &&
      (data.positionStr.toUpperCase().startsWith("KRUN") ||
        data.positionStr.toUpperCase().startsWith("KRVC")))
  ) {
    const baseImg = await loadImage("/kinetic-bib-clean-base.jpg?v=20261221_official_v2");
    const canvas = document.createElement("canvas");
    canvas.width = 1536;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not acquire 2D canvas context");

    // Draw official Kinetic Run master bib base (with embedded verified Leaderboard QR)
    ctx.drawImage(baseImg, 0, 0, 1536, 1024);

    // 1. Participant Name inside white center placard (x=768, y=514)
    const nameClean = formatCertificateRunnerName(data.runnerName || "PARTICIPANT").toUpperCase();
    let nameSize = 46;
    ctx.font = `700 ${nameSize}px "OfficialTimesBold", "Georgia", "Times New Roman", serif`;
    while (ctx.measureText(nameClean).width > 1160 && nameSize > 22) {
      nameSize -= 1;
      ctx.font = `700 ${nameSize}px "OfficialTimesBold", "Georgia", "Times New Roman", serif`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#181410";
    ctx.fillText(nameClean, 768, 514);

    // 2. Giant Bib Number (KRUN-XXXX) centered inside white placard (x=768, y=622)
    let bibDisplay = (data.positionStr || "KRUN-1001").toUpperCase().trim();
    if (!bibDisplay.startsWith("KRUN") && !bibDisplay.startsWith("KRVC")) {
      bibDisplay = `KRUN-${bibDisplay}`;
    }
    let fontSize = 114;
    ctx.font = `900 ${fontSize}px "OfficialArialBlack", "Arial Black", "Impact", "Arial", sans-serif`;
    while (ctx.measureText(bibDisplay).width > 1160 && fontSize > 60) {
      fontSize -= 2;
      ctx.font = `900 ${fontSize}px "OfficialArialBlack", "Arial Black", "Impact", "Arial", sans-serif`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f59e0b";
    ctx.fillText(bibDisplay, 768 + 4, 622 + 4);
    ctx.fillStyle = "#11100d";
    ctx.fillText(bibDisplay, 768, 622);

    // 3. Dynamic Distance (x=313, y=804) & Activity (x=805, y=804) in black bar
    let distStr = (data.distance || "5 KM").toUpperCase().trim();
    if (!distStr.endsWith("KM") && !distStr.endsWith("K")) distStr += " KM";
    const catStr = (data.category || "RUNNING").toUpperCase().trim();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fbbf24";
    ctx.font = `900 36px "OfficialArialBlack", "Arial Black", "Arial", sans-serif`;
    ctx.fillText(distStr, 249, 804);
    ctx.fillText(catStr, 697, 804);

    return canvas;
  }

  if (data.isCancerEvent || (data.positionStr && data.positionStr.toUpperCase().startsWith("NCAD"))) {
    const baseImg = await loadImage("/cancer-bib-clean-base-master.jpg?v=20261121_master_v12");
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 682;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not acquire 2D canvas context");

    // Draw pristine master base (matching media_1795206970222_13035be4.jpg 100%)
    ctx.drawImage(baseImg, 0, 0, 1024, 682);

    // 1. Participant Name: optically centered cleanly in the white athlete box above bib number at (512, 250)
    const rawRunnerName = (data.runnerName || "RUNNER").trim();
    const nameDisplay = formatCertificateRunnerName(rawRunnerName).toUpperCase();
    let nameSize = 38;
    ctx.font = `bold ${nameSize}px "Georgia", "Times New Roman", Times, serif`;
    let nameW = ctx.measureText(nameDisplay).width;
    while (nameW > 700 && nameSize > 20) {
      nameSize -= 1;
      ctx.font = `bold ${nameSize}px "Georgia", "Times New Roman", Times, serif`;
      nameW = ctx.measureText(nameDisplay).width;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#260a44";
    ctx.fillText(nameDisplay, 512, 250);

    // 2. Giant Official Bib Number (perfectly centered between divider lines at x=512, y=353)
    let bibDisplay = (data.positionStr || "NCAD-1001").toUpperCase().trim();
    if (data.isCancerEvent && !bibDisplay.startsWith("NCAD-") && !bibDisplay.startsWith("NCAD")) {
      bibDisplay = `NCAD-${bibDisplay}`;
    }
    let fontSize = 112;
    ctx.font = `bold ${fontSize}px "Arial", "Segoe UI", sans-serif`;
    let numW = ctx.measureText(bibDisplay).width;
    while (numW > 880 && fontSize > 50) {
      fontSize -= 2;
      ctx.font = `bold ${fontSize}px "Arial", "Segoe UI", sans-serif`;
      numW = ctx.measureText(bibDisplay).width;
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#310a66";
    ctx.fillText(bibDisplay, 512, 353);

    // 2. Athlete Data Badges Bar at bottom of card (centered at x=512, y=515)
    const distClean = (data.distance || "5 KM").toUpperCase().trim();
    const distDisplay = distClean.endsWith("KM") || distClean.endsWith("K") ? distClean : `${distClean} KM`;
    const catDisplay = (data.category || "RUNNING").toUpperCase().trim();
    const botText = `DISTANCE: ${distDisplay}   |   CATEGORY: ${catDisplay}`;

    ctx.font = `bold 22px "Arial", "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#291346";
    ctx.fillText(botText, 512, 515);

    return canvas;
  }

  const baseImg = await loadImage("/iaf-bib-clean-base.jpg?v=20261031_v3");
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 682;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not acquire 2D canvas context");

  // Draw clean full-bleed base
  ctx.drawImage(baseImg, 0, 0, 1024, 682);

  // 1. Distance header (e.g. "10 KM" / "5 KM")
  let distStr = (data.distance || "5 KM").toUpperCase().trim();
  if (!distStr.endsWith("KM") && !distStr.endsWith("K")) distStr += " KM";
  ctx.font = `900 26px "OfficialArialBlack", "Arial Black", "Impact", "Arial", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#874f41";
  ctx.fillText(distStr, 512, 318);

  // 2. Big Rank Position / Bib Number (e.g. "1242", "1001")
  const posStr = data.positionStr || "1001";
  ctx.font = `900 170px "OfficialArialBlack", "Arial Black", "Impact", "Arial", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#001834";
  ctx.fillText(posStr, 512, 426);

  // 3. Runner Name in bottom badge
  const nameClean = (data.runnerName || "RUNNER").toUpperCase().trim();
  let nameSize = 22;
  if (nameClean.length > 20) nameSize = 18;
  else if (nameClean.length > 15) nameSize = 20;

  ctx.font = `900 ${nameSize}px "OfficialArialBlack", "Arial Black", "Impact", "Arial", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`— ${nameClean} —`, 512, 560);

  return canvas;
}

/**
 * Render Official Certificate onto HTML5 Canvas
 */
export async function renderCertCanvas(data: CertRenderData): Promise<HTMLCanvasElement> {
  await ensureCanvasFonts();

  if (data.isKineticEvent) {
    const baseImg = await loadImage("/kinetic-cert-clean-base.jpg?v=20261216_v1");
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 683;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not acquire 2D canvas context");

    // Draw pristine Kinetic Run master base (including embedded Leaderboard QR at bottom-right)
    ctx.drawImage(baseImg, 0, 0, 1024, 683);

    // 1. Participant Name: centered at (570, 360) using self-hosted OfficialTimesBold for 100% consistent rendering on every device
    const nameDisplay = formatCertificateRunnerName(data.runnerName);
    let nameSize = 46;
    ctx.font = `italic 700 ${nameSize}px "OfficialTimesBold", "Georgia", "Times New Roman", serif`;
    let measuredWidth = ctx.measureText(nameDisplay).width;
    while (measuredWidth > 540 && nameSize > 24) {
      nameSize -= 1;
      ctx.font = `italic 700 ${nameSize}px "OfficialTimesBold", "Georgia", "Times New Roman", serif`;
      measuredWidth = ctx.measureText(nameDisplay).width;
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#181410";
    ctx.fillText(nameDisplay, 570, 360);

    // 2. Three Detail Badges (Distance, Issue Date, Official Time) at y=540 using self-hosted OfficialTimesBold
    ctx.font = `700 18px "OfficialTimesBold", "Georgia", "Times New Roman", serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#16120e";

    // Pill 1: Distance (Center x=221, y=540)
    let distStr = (data.distance || "5 KM").toUpperCase().trim();
    if (!distStr.endsWith("KM") && !distStr.endsWith("K")) distStr += " KM";
    else if (distStr.endsWith("K")) distStr += "M";
    ctx.fillText(distStr, 221, 540);

    // Pill 2: Issue Date (Center x=450, y=540)
    const dateDisplay = (data.dateStr || "21 Dec 2026").trim();
    ctx.fillText(dateDisplay, 450, 540);

    // Pill 3: Official Time (Center x=685, y=540)
    let timeDisplay = (data.finishTimeStr || data.officialTime || "").trim();
    if (!timeDisplay && data.finishTimeSeconds && Number.isFinite(data.finishTimeSeconds)) {
      const s = Math.round(data.finishTimeSeconds);
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      const sec = s % 60;
      timeDisplay = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
    }
    if (!timeDisplay) timeDisplay = "Verified Finisher";
    ctx.fillText(timeDisplay, 685, 540);

    return canvas;
  }

  if (data.isCancerEvent) {
    const baseImg = await loadImage("/cancer-cert-clean-base-master.jpg?v=20261121_final_master_v1");
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 682;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not acquire 2D canvas context");

    // Draw pristine master base (zero watermark, zero artifacts, ribbon QR 100% intact from master)
    ctx.drawImage(baseImg, 0, 0, 1024, 682);

    // 1. Participant Name: optically centered between "This is to certify that" and the gold diamond at (444, 278)
    // Responsive auto-scaling prevents any clipping or overlap for multi-word or long names
    const nameDisplay = formatCertificateRunnerName(data.runnerName);
    let nameSize = 44;
    ctx.font = `700 ${nameSize}px "OfficialTimesBold", "Georgia", "Times New Roman", serif`;
    let measuredWidth = ctx.measureText(nameDisplay).width;
    while (measuredWidth > 520 && nameSize > 22) {
      nameSize -= 1;
      ctx.font = `700 ${nameSize}px "OfficialTimesBold", "Georgia", "Times New Roman", serif`;
      measuredWidth = ctx.measureText(nameDisplay).width;
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#2c0d48"; // Imperial Royal Plum
    ctx.fillText(nameDisplay, 444, 278);

    // 2. The Three Detail Badges (Distance, Issue Date, Official Time)
    // Aligned mathematically dead-center inside the three white pill boxes at y=502
    ctx.font = `bold 18px "Segoe UI", "Arial", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#230f3c"; // Deep Plum

    // A. Pill 1: Distance (Center x=252, y=502)
    let distStr = (data.distance || "5 KM").toUpperCase().trim();
    if (!distStr.endsWith("KM") && !distStr.endsWith("K")) distStr += " KM";
    else if (distStr.endsWith("K")) distStr += "M";
    ctx.fillText(distStr, 252, 502);

    // B. Pill 2: Issue Date (Center x=454, y=502)
    const dateDisplay = (data.dateStr || "15 Nov 2026").trim();
    ctx.fillText(dateDisplay, 454, 502);

    // C. Pill 3: Official Time (Center x=652, y=502)
    let timeDisplay = (data.finishTimeStr || data.officialTime || "").trim();
    if (!timeDisplay && data.finishTimeSeconds && Number.isFinite(data.finishTimeSeconds)) {
      const s = Math.round(data.finishTimeSeconds);
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      const sec = s % 60;
      timeDisplay = h > 0
        ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
        : `00:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
    }
    if (!timeDisplay) timeDisplay = "Verified Finisher";
    ctx.fillText(timeDisplay, 652, 502);

    return canvas;
  }

  const baseImg = await loadImage("/iaf-cert-clean-base.jpg?v=20261115_v4");
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 682;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not acquire 2D canvas context");

  // Draw clean base
  ctx.drawImage(baseImg, 0, 0, 1024, 682);

  // 1. Runner Name in metallic gold serif with shadow
  const nameClean = (data.runnerName || "RUNNER").toUpperCase().trim();
  let nameSize = 34;
  if (nameClean.length > 22) nameSize = 24;
  else if (nameClean.length > 16) nameSize = 28;

  ctx.font = `bold ${nameSize}px "OfficialTimesBold", "Times New Roman", Times, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Subtle dark shadow
  ctx.fillStyle = "#050a14";
  ctx.fillText(nameClean, 513, 308);
  // Metallic gold fill
  ctx.fillStyle = "#f6d791";
  ctx.fillText(nameClean, 512, 307);

  // 2. Distance number (e.g. "10" or "5") - clean elevation at y=471 to preserve unbroken gold underline
  const distVal = data.distance.toUpperCase().replace("KM", "").replace("K", "").trim() || "5";
  ctx.font = `bold 20px "OfficialTimesBold", "Times New Roman", Times, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f6d791";
  ctx.fillText(distVal, 330, 471);

  // 3. Date - clean elevation at y=471 with generous clearance above y=478 underline
  const dateStr = data.dateStr || "31  /  10  /  2026";
  ctx.fillText(dateStr, 522, 471);

  // 4. Delicate Signature - professional cursive signature cleanly embedded directly into certificate artwork
  ctx.font = `30px "AlexBrush", "Brush Script MT", "Segoe Script", cursive`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  // Subtle dark micro-depth for crisp legibility against sky
  ctx.fillStyle = "rgba(6, 12, 22, 0.85)";
  ctx.fillText("Runnerup", 696, 467);
  // Rich royal metallic gold
  ctx.fillStyle = "#f6d791";
  ctx.fillText("Runnerup", 695, 466);

  // 5. Official IAF Leaderboard QR Code Badge (Pure QR display - no text labels, luxury dark gold card)
  try {
    const qrImg = await loadImage("/iaf-leaderboard-10k-gold-qr.png");
    const qx = 834, qy = 418, qw = 78, qh = 78, r = 8;
    ctx.save();
    
    // Outer Obsidian Glass with Antique Gold border
    ctx.beginPath();
    ctx.moveTo(qx + r, qy);
    ctx.arcTo(qx + qw, qy, qx + qw, qy + qh, r);
    ctx.arcTo(qx + qw, qy + qh, qx, qy + qh, r);
    ctx.arcTo(qx, qy + qh, qx, qy, r);
    ctx.arcTo(qx, qy, qx + qw, qy, r);
    ctx.closePath();
    ctx.fillStyle = "rgba(8, 16, 28, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner Luminous Gold Hairline
    const ir = 6, ix = qx + 3, iy = qy + 3, iw = qw - 6, ih = qh - 6;
    ctx.beginPath();
    ctx.moveTo(ix + ir, iy);
    ctx.arcTo(ix + iw, iy, ix + iw, iy + ih, ir);
    ctx.arcTo(ix + iw, iy + ih, ix, iy + ih, ir);
    ctx.arcTo(ix, iy + ih, ix, iy, ir);
    ctx.arcTo(ix, iy, ix + iw, iy, ir);
    ctx.closePath();
    ctx.strokeStyle = "rgba(246, 215, 145, 0.6)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Four Gold Corner Accent Dots
    ctx.fillStyle = "rgba(246, 215, 145, 0.9)";
    for (const [dotX, dotY] of [
      [qx + 6, qy + 6],
      [qx + qw - 6, qy + 6],
      [qx + 6, qy + qh - 6],
      [qx + qw - 6, qy + qh - 6],
    ]) {
      ctx.beginPath();
      ctx.arc(dotX, dotY, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Centered Gold QR Code (Clean QR only - no text labels)
    const qrSize = 62;
    ctx.drawImage(qrImg, qx + (qw - qrSize) / 2, qy + (qh - qrSize) / 2, qrSize, qrSize);
    ctx.restore();
  } catch (e) {
    // Graceful fallback if QR asset fails to load
  }

  return canvas;
}

/**
 * 📱 Idea 4: Instant 1-Click Instagram & WhatsApp Story Card Renderer (1080 x 1920 - 9:16)
 * Generates an ultra-high resolution shareable story graphic for athletes to share on social media.
 */
export async function renderStoryCanvas(data: StoryRenderData): Promise<HTMLCanvasElement> {
  await ensureCanvasFonts();

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not acquire 2D canvas context");

  const eventTitle = (data.eventName || "").toLowerCase();
  const bib = (data.bibNumber || "").toUpperCase();

  const isCancer =
    Boolean(data.isCancerEvent) ||
    eventTitle.includes("cancer") ||
    bib.startsWith("NCAD") ||
    (/^2[0-9]{3}$/.test(bib) && !bib.startsWith("1"));

  const isKinetic =
    !isCancer &&
    (Boolean(data.isKineticEvent) ||
      eventTitle.includes("kinetic") ||
      bib.startsWith("KRUN"));

  const isIaf = !isCancer && !isKinetic;

  // 1. Premium Midnight Canvas Background (Event Themed)
  const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1920);
  if (isCancer) {
    bgGrad.addColorStop(0, "#080312");
    bgGrad.addColorStop(0.3, "#120824");
    bgGrad.addColorStop(0.7, "#0c051a");
    bgGrad.addColorStop(1, "#05020a");
  } else if (isIaf) {
    bgGrad.addColorStop(0, "#030712");
    bgGrad.addColorStop(0.3, "#071328");
    bgGrad.addColorStop(0.7, "#040d1a");
    bgGrad.addColorStop(1, "#02060d");
  } else {
    bgGrad.addColorStop(0, "#05080c");
    bgGrad.addColorStop(0.3, "#0b121a");
    bgGrad.addColorStop(0.7, "#080d14");
    bgGrad.addColorStop(1, "#040608");
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1080, 1920);

  // 2. Dynamic Energy Angle Streaks (Background motion lines)
  ctx.save();
  ctx.lineWidth = 1.5;
  const streakColor = isCancer
    ? "rgba(168, 85, 247, 0.05)"
    : isIaf
      ? "rgba(56, 189, 248, 0.05)"
      : "rgba(255, 75, 38, 0.04)";
  for (let i = -400; i < 2000; i += 180) {
    ctx.strokeStyle = streakColor;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 600, 1920);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Ambient Halo Behind Medal (Radial Glow)
  ctx.save();
  const medalCenterX = 540;
  const medalCenterY = 700;
  const radialGlow = ctx.createRadialGradient(medalCenterX, medalCenterY, 50, medalCenterX, medalCenterY, 480);
  if (isCancer) {
    radialGlow.addColorStop(0, "rgba(168, 85, 247, 0.38)");
    radialGlow.addColorStop(0.4, "rgba(245, 158, 11, 0.22)");
    radialGlow.addColorStop(0.8, "rgba(147, 51, 234, 0.05)");
    radialGlow.addColorStop(1, "transparent");
  } else if (isIaf) {
    radialGlow.addColorStop(0, "rgba(14, 165, 233, 0.35)");
    radialGlow.addColorStop(0.4, "rgba(3, 105, 161, 0.20)");
    radialGlow.addColorStop(0.8, "rgba(2, 132, 199, 0.05)");
    radialGlow.addColorStop(1, "transparent");
  } else {
    radialGlow.addColorStop(0, "rgba(255, 75, 38, 0.28)");
    radialGlow.addColorStop(0.4, "rgba(245, 158, 11, 0.15)");
    radialGlow.addColorStop(0.8, "rgba(230, 72, 51, 0.04)");
    radialGlow.addColorStop(1, "transparent");
  }
  ctx.fillStyle = radialGlow;
  ctx.fillRect(0, 200, 1080, 1000);
  ctx.restore();

  // 4. Subtle Outer Framing Inset
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 1008, 1848);

  // Corner Accent Marks
  const corners = [
    [36, 36],
    [1044, 36],
    [36, 1884],
    [1044, 1884],
  ];
  ctx.strokeStyle = isCancer ? "#a855f7" : isIaf ? "#38bdf8" : "#ff4b26";
  ctx.lineWidth = 4;
  corners.forEach(([cx, cy]) => {
    const dirX = cx === 36 ? 1 : -1;
    const dirY = cy === 36 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(cx, cy + dirY * 30);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dirX * 30, cy);
    ctx.stroke();
  });
  ctx.restore();

  // 5. Header Brand Eyebrow
  const isPledgeMode = data.storyMode === "pledge";
  const isPaid = data.isPaid !== false;

  ctx.save();
  ctx.fillStyle = isCancer ? "#170c2a" : isIaf ? "#0c192c" : "#121820";
  ctx.strokeStyle = isCancer
    ? "rgba(168, 85, 247, 0.6)"
    : isIaf
      ? "rgba(56, 189, 248, 0.6)"
      : isPledgeMode
        ? "rgba(59, 130, 246, 0.5)"
        : "rgba(245, 158, 11, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(280, 90, 520, 48, 24);
  ctx.fill();
  ctx.stroke();

  ctx.font = `bold 18px "Arial Black", "Impact", "Arial", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = isCancer ? "#fbbf24" : isIaf ? "#38bdf8" : isPledgeMode ? "#60a5fa" : "#f59e0b";
  ctx.fillText(
    isCancer
      ? "🎗️ RUNNERUP · OFFICIAL CHARITY CHALLENGE"
      : isIaf
        ? "✈️ RUNNERUP · OFFICIAL VIRTUAL RUN"
        : isPledgeMode
          ? "⚡ RUNNERUP · OFFICIAL CHALLENGE PLEDGE"
          : "⚡ RUNNERUP · OFFICIAL VIRTUAL RUN",
    540,
    114
  );
  ctx.restore();

  // 6. Header Event Title
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (isCancer) {
    ctx.font = `900 42px "Arial Black", "Arial", sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("NATIONAL CANCER", 540, 182);

    ctx.font = `bold 30px "Arial Black", sans-serif`;
    ctx.fillStyle = "#c084fc";
    ctx.fillText("AWARENESS DAY 2026", 540, 228);

    ctx.font = `bold 16px "Arial", sans-serif`;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("7–15 NOVEMBER 2026 · RUN FOR AWARENESS", 540, 268);
  } else if (isIaf) {
    ctx.font = `900 42px "Arial Black", "Arial", sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("INDIAN AIR FORCE DAY", 540, 182);

    ctx.font = `bold 28px "Arial Black", sans-serif`;
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("VIRTUAL CHALLENGE 2026", 540, 228);

    ctx.font = `bold 16px "Arial", sans-serif`;
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("8 OCTOBER 2026 · TOUCH THE SKY WITH GLORY", 540, 268);
  } else {
    ctx.font = `900 48px "Arial Black", "Arial", sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("KINETIC RUN", 540, 185);

    ctx.font = `bold 28px "Arial Black", sans-serif`;
    ctx.fillStyle = "#ff5e3a";
    ctx.fillText(isPledgeMode ? "I'M IN! CHALLENGE ACCEPTED" : "VIRTUAL CHALLENGE 2026", 540, 230);

    ctx.font = `bold 16px "Arial", sans-serif`;
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("10–20 DECEMBER 2026 · ALL-INDIA GPS CHALLENGE", 540, 268);
  }
  ctx.restore();

  // 7. Render Authentic 3D Finisher Medal (Event Specific)
  const medalSrc = isCancer
    ? data.medalSide === "back"
      ? "/images/cancer-awareness-medal-back.png"
      : "/images/cancer-awareness-medal-front.png"
    : isIaf
      ? data.medalSide === "back"
        ? "/images/iaf-medal-back.png"
        : "/images/iaf-medal-front.png"
      : data.medalSide === "back"
        ? "/images/kinetic-run-medal-back.png?v=2"
        : "/images/kinetic-run-medal-front.png?v=2";

  try {
    let medalImg: HTMLImageElement;
    try {
      medalImg = await loadImage(medalSrc);
    } catch {
      const fallbackSrc = medalSrc.includes(".png")
        ? medalSrc.replace(".png", ".webp")
        : medalSrc.replace(".webp", ".png");
      medalImg = await loadImage(fallbackSrc);
    }

    // Realistic hardware drop shadow
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(540, 1070, 240, 28, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
    ctx.filter = "blur(18px)";
    ctx.fill();
    ctx.restore();

    // Proportional fit within 500x740 area
    const maxW = 500;
    const maxH = 740;
    const imgRatio = (medalImg.width || 500) / (medalImg.height || 740);
    let drawW = maxW;
    let drawH = drawW / imgRatio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * imgRatio;
    }
    const drawX = 540 - drawW / 2;
    const drawY = 320 + (maxH - drawH) / 2;
    ctx.drawImage(medalImg, drawX, drawY, drawW, drawH);
  } catch (err) {
    console.warn("Could not load medal for story canvas:", err);
  }

  // 8. Tier Pill Floating Below Medal
  const tier = data.tierName || "SPEEDSTER";
  ctx.save();
  const tierGrad = ctx.createLinearGradient(280, 0, 800, 0);
  if (isCancer) {
    tierGrad.addColorStop(0, "#6b21a8");
    tierGrad.addColorStop(0.5, "#a855f7");
    tierGrad.addColorStop(1, "#d97706");
  } else if (isIaf) {
    tierGrad.addColorStop(0, "#0284c7");
    tierGrad.addColorStop(0.5, "#38bdf8");
    tierGrad.addColorStop(1, "#0369a1");
  } else if (isPledgeMode) {
    if (!isPaid) {
      tierGrad.addColorStop(0, "#2563eb");
      tierGrad.addColorStop(0.5, "#38bdf8");
      tierGrad.addColorStop(1, "#2563eb");
    } else {
      tierGrad.addColorStop(0, "#ea580c");
      tierGrad.addColorStop(0.5, "#fbbf24");
      tierGrad.addColorStop(1, "#ea580c");
    }
  } else {
    tierGrad.addColorStop(0, "#ea580c");
    tierGrad.addColorStop(0.5, "#f59e0b");
    tierGrad.addColorStop(1, "#ea580c");
  }

  ctx.fillStyle = tierGrad;
  ctx.beginPath();
  ctx.roundRect(280, 1120, 520, 52, 26);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `bold 20px "Arial Black", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  if (isCancer) {
    ctx.fillText("🎗️ CANCER AWARENESS FINISHER", 540, 1146);
  } else if (isIaf) {
    ctx.fillText("✈️ AIR FORCE DAY FINISHER", 540, 1146);
  } else if (isPledgeMode) {
    ctx.fillStyle = "#000000";
    ctx.fillText(
      !isPaid ? "🎯 REGISTERED CHALLENGER · PLEDGED" : "⚡ CONFIRMED ATHLETE · READY FOR GLORY",
      540,
      1146
    );
  } else {
    ctx.fillStyle = "#000000";
    ctx.fillText(`⚡ VERIFIED ${tier} TIER ATHLETE`, 540, 1146);
  }
  ctx.restore();

  // 9. Glassmorphic Runner Achievement Console (Bottom Box)
  const cardX = 80;
  const cardY = 1220;
  const cardW = 920;
  const cardH = 470;
  const cardR = 32;

  ctx.save();
  ctx.fillStyle = isCancer
    ? "rgba(18, 12, 30, 0.94)"
    : isIaf
      ? "rgba(8, 18, 32, 0.94)"
      : "rgba(14, 21, 30, 0.94)";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, cardR);
  ctx.fill();
  ctx.strokeStyle = isCancer
    ? "rgba(168, 85, 247, 0.35)"
    : isIaf
      ? "rgba(56, 189, 248, 0.35)"
      : isPledgeMode && !isPaid
        ? "rgba(56, 189, 248, 0.3)"
        : "rgba(255, 255, 255, 0.15)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Subtle top accent line on the card
  ctx.strokeStyle = isCancer
    ? "#a855f7"
    : isIaf
      ? "#38bdf8"
      : isPledgeMode && !isPaid
        ? "#38bdf8"
        : "#ff4b26";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cardX + 40, cardY, cardW - 80, 4, 2);
  ctx.stroke();

  // Eyebrow
  ctx.font = `bold 18px "Arial Black", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = isCancer
    ? "#fbbf24"
    : isIaf
      ? "#38bdf8"
      : isPledgeMode && !isPaid
        ? "#38bdf8"
        : "#f59e0b";
  if (isCancer) {
    ctx.fillText("🎗️ RUN FOR AWARENESS · RUN FOR A HEALTHIER TOMORROW", 540, cardY + 50);
  } else if (isIaf) {
    ctx.fillText("✈️ TOUCH THE SKY WITH GLORY · PROUD INDIAN", 540, cardY + 50);
  } else if (isPledgeMode) {
    ctx.fillText(
      !isPaid ? "🎯 OFFICIAL RACE PLEDGE · 10–20 DEC" : "🏁 CONFIRMED RACER · FINISHER KIT RESERVED",
      540,
      cardY + 50
    );
  } else {
    ctx.fillText("🏆 OFFICIAL FINISHER · NATIONAL EDITION", 540, cardY + 50);
  }

  // Runner Full Name
  const runnerDisplay = (data.runnerName || "RUNNER").toUpperCase().trim();
  let nameSize = 54;
  if (runnerDisplay.length > 20) nameSize = 40;
  else if (runnerDisplay.length > 14) nameSize = 46;

  ctx.font = `bold ${nameSize}px "Georgia", "Times New Roman", serif`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(runnerDisplay, 540, cardY + 115);

  // 3 Stats Boxes inside Card
  const statBoxY = cardY + 180;
  const statBoxW = 260;
  const statBoxH = 110;
  const statGap = 20;
  const statStartX = cardX + (cardW - (statBoxW * 3 + statGap * 2)) / 2;

  let distClean = (data.distance || (isCancer ? "5 KM" : "10 KM")).toUpperCase().trim();
  if (!distClean.endsWith("KM") && !distClean.endsWith("K")) distClean += " KM";

  const defaultBib = isCancer ? "NCAD-1001" : isIaf ? "1001" : "KRUN-1001";
  const bibStr = data.bibNumber || defaultBib;

  const stats = isPledgeMode
    ? [
        { label: "GOAL DISTANCE", val: distClean, sub: "Challenge Target" },
        { label: "CHALLENGE DATES", val: isCancer ? "7–15 NOV" : isIaf ? "8 OCT" : "10–20 DEC", sub: "All-India Virtual" },
        { label: "RACE BIB", val: bibStr, sub: isPaid ? "Confirmed Kit" : "Registered" },
      ]
    : [
        { label: "DISTANCE", val: distClean, sub: "Conquered" },
        { label: "FINISH TIME", val: data.timeStr || "00:26:19", sub: "Verified" },
        { label: "AVG PACE", val: data.paceStr || "5:15 /KM", sub: "GPS Tracked" },
      ];

  stats.forEach((s, idx) => {
    const bx = statStartX + idx * (statBoxW + statGap);
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.strokeStyle = isCancer
      ? "rgba(168, 85, 247, 0.25)"
      : isIaf
        ? "rgba(56, 189, 248, 0.25)"
        : "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, statBoxY, statBoxW, statBoxH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.font = `bold 13px "Arial", sans-serif`;
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "center";
    ctx.fillText(s.label, bx + statBoxW / 2, statBoxY + 28);

    ctx.font = `900 24px "Arial Black", "Arial", sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(s.val, bx + statBoxW / 2, statBoxY + 62);

    ctx.font = `bold 12px "Arial", sans-serif`;
    ctx.fillStyle = isPledgeMode && !isPaid ? "#38bdf8" : "#10b981";
    ctx.fillText(`✓ ${s.sub}`, bx + statBoxW / 2, statBoxY + 92);
    ctx.restore();
  });

  // Runner Bib & Authenticity Tag inside card
  ctx.font = `bold 18px "Arial Black", sans-serif`;
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.fillText(`OFFICIAL RACE BIB: ${bibStr}`, 540, cardY + 340);

  ctx.font = `bold 15px "Arial", sans-serif`;
  ctx.fillStyle = "#64748b";
  ctx.fillText("WORKS WITH STRAVA · GARMIN · APPLE WATCH · COROS · NRC", 540, cardY + 380);

  ctx.font = `bold 13px "Arial", sans-serif`;
  if (isCancer) {
    ctx.fillStyle = "#c084fc";
    ctx.fillText("🎗️ 100% VERIFIED ATHLETE RECORD · OFFICIAL COMMEMORATIVE FINISHER MEDAL", 540, cardY + 418);
  } else if (isIaf) {
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("🇮🇳 100% VERIFIED ATHLETE RECORD · OFFICIAL IAF FINISHER MEDAL", 540, cardY + 418);
  } else if (isPledgeMode && !isPaid) {
    ctx.fillStyle = "#f59e0b";
    ctx.fillText("★ UPGRADE TO FINISHER KIT (₹499) TO CLAIM 3D SCULPTED PHYSICAL MEDAL ★", 540, cardY + 418);
  } else {
    ctx.fillStyle = "#10b981";
    ctx.fillText("100% VERIFIED ATHLETE RECORD · FREE DOORSTEP MEDAL DELIVERY", 540, cardY + 418);
  }
  ctx.restore();

  // 10. Social Tag Footer
  ctx.save();
  ctx.font = `bold 22px "Arial Black", "Arial", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = isCancer ? "#fbbf24" : isIaf ? "#38bdf8" : "#ff5e3a";
  ctx.fillText(
    isCancer
      ? "TAG @RUNNERUP.IN TO GET FEATURED IN HALL OF FAME 🎗️"
      : isIaf
        ? "TAG @RUNNERUP.IN TO GET FEATURED IN HALL OF FAME 🇮🇳"
        : "TAG @RUNNERUP.IN TO GET FEATURED IN HALL OF FAME 📸",
    540,
    1750
  );

  ctx.font = `bold 18px "Arial", sans-serif`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("WWW.RUNNERUP.IN · INDIA'S PREMIER VIRTUAL RACES", 540, 1800);
  ctx.restore();

  return canvas;
}

/**
 * Trigger instant browser download from Canvas with 0 server involvement
 */
export function triggerCanvasDownload(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Canvas export failed"));
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        resolve();
      },
      "image/jpeg",
      0.99,
    );
  });
}
