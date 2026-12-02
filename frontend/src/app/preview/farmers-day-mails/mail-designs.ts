export type MailKind = "promo" | "confirmation";

export type MailDesignId =
  | "obsidian-vip"
  | "heritage-harvest"
  | "race-pass-ticket"
  | "sunrise-flagship"
  | "emerald-bento";

export type MailDesignSpec = {
  id: MailDesignId;
  num: number;
  name: string;
  badge: string;
  summary: string;
};

export const MAIL_DESIGNS: MailDesignSpec[] = [
  {
    id: "obsidian-vip",
    num: 1,
    name: "Design 1 — Dark Obsidian & Gold VIP Showcase",
    badge: "Chosen · Mobile-Fixed V2",
    summary:
      "Responsive dark stadium VIP showcase with dual Front+Back 3D medals, full-width mobile-stacking kit cards, inspiring story-led copy, and golden EARLY100 voucher.",
  },
  {
    id: "heritage-harvest",
    num: 2,
    name: "Design 2 — Heritage Harvest Editorial Card",
    badge: "Crisp Light Editorial",
    summary:
      "Deep forest-green hero featuring the 3D medal centerpiece, highlight metric ribbon, clean structured kit showcase with icons, and crisp challenge timeline.",
  },
  {
    id: "race-pass-ticket",
    num: 3,
    name: "Design 3 — Athletic Race Pass / Boarding Ticket",
    badge: "Ticket Pass Layout",
    summary:
      "Sports boarding-pass layout with perforated tear-off divider, golden EARLY100 VIP pass (or Bib Pass #1051 in confirmation), and high-contrast key specs.",
  },
  {
    id: "sunrise-flagship",
    num: 4,
    name: "Design 4 — Saffron & Emerald Sunrise Celebration",
    badge: "High-Energy Tricolor",
    summary:
      "Vibrant harvest sunrise header, bold headline hierarchy, twin-view medal strip, visual reward icon checklist, and urgent community offer block.",
  },
  {
    id: "emerald-bento",
    num: 5,
    name: "Design 5 — Minimalist Emerald & Brass Bento",
    badge: "Modern Apple / Stripe Bento",
    summary:
      "Ultra-clean modern bento modular tiles with structured 2-column feature cards, subtle gold hairlines, and crisp executive typography.",
  },
];

const IMG_BASE = "https://www.runnerup.in";
const REGISTER_PROMO_URL =
  "https://www.runnerup.in/register?event=farmers-day-virtual-challenge-2026&coupon=EARLY100";
const EVENT_URL =
  "https://www.runnerup.in/events/farmers-day-virtual-challenge-2026";

const IMAGES = {
  medalFront: `${IMG_BASE}/images/farmers-day-medal-front.webp`,
  medalBack: `${IMG_BASE}/images/farmers-day-medal-back.webp`,
  keychain: `${IMG_BASE}/images/icons/farmers-day/keychain.webp`,
  magnet: `${IMG_BASE}/images/icons/farmers-day/magnet.webp`,
  hoodie: `${IMG_BASE}/images/icons/farmers-day/hoodie.webp`,
  bib: `${IMG_BASE}/images/icons/farmers-day/bib.webp`,
  certificate: `${IMG_BASE}/images/icons/farmers-day/certificate.webp`,
  delivery: `${IMG_BASE}/images/icons/farmers-day/delivery.webp`,
};

function wrapDoc(title: string, bg: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <meta name="x-apple-disable-message-reformatting"/>
  <title>${title}</title>
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    * { box-sizing: border-box; }
    @media only screen and (max-width: 580px) {
      .outer-pad { padding: 12px 8px !important; }
      .inner-pad { padding: 20px 16px !important; }
      .kit-col {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        padding: 4px 0 !important;
      }
      .step-col {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        padding: 5px 0 !important;
      }
      .hero-title { font-size: 21px !important; line-height: 1.22 !important; }
      .medal-img { width: 112px !important; }
      .cta-btn { display: block !important; width: 100% !important; text-align: center !important; padding: 14px 18px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${bg};font-family:'Segoe UI',Roboto,-apple-system,BlinkMacSystemFont,Arial,sans-serif;width:100% !important;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${bg};width:100%;table-layout:fixed;">
    <tr>
      <td align="center" class="outer-pad" style="padding:20px 10px;">
        ${bodyHtml}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function footerContacts(dark: boolean, unsubscribeUrl?: string): string {
  const muted = dark ? "#94a3b8" : "#64748b";
  const link = dark ? "#fbbf24" : "#d97706";
  const accent = dark ? "#fb923c" : "#ea580c";
  const brand = dark ? "#ffffff" : "#0b2419";
  return `
    <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:${brand};">
      Team RunnerUp 🏅 &middot; <a href="https://www.runnerup.in" style="color:${link};text-decoration:none;">www.runnerup.in</a>
    </p>
    <p style="margin:0;font-size:12px;color:${muted};line-height:1.6;">
      Questions? Reply directly, email
      <a href="mailto:runnerupofficials@gmail.com" style="color:${accent};font-weight:700;text-decoration:none;">runnerupofficials@gmail.com</a>
      or WhatsApp:
      <a href="https://wa.me/918287831071" style="color:${accent};font-weight:700;text-decoration:none;">+91 82878 31071</a>
    </p>${
      unsubscribeUrl
        ? `<p style="margin:10px 0 0;font-size:11px;color:#64748b;">
             Don&rsquo;t want challenge invites? <a href="${unsubscribeUrl}" style="color:#94a3b8;text-decoration:underline;">Unsubscribe</a>
           </p>`
        : ""
    }`;
}

/** Hybrid fluid ("spongy") kit cards: 2 columns on desktop (>540px), full-width single stack on mobile EVEN if <style> is stripped. */
function kitRowsHtml(dark: boolean): string {
  const cardBg = dark ? "#121b26" : "#f8fafc";
  const border = dark ? "#243242" : "#e2e8f0";
  const titleCol = dark ? "#ffffff" : "#0f172a";
  const descCol = dark ? "#cbd5e1" : "#475569";
  const pillBg = dark ? "rgba(251,191,36,0.14)" : "#fef3c7";
  const pillCol = dark ? "#fcd34d" : "#92400e";

  const items: Array<[string, string, string, string]> = [
    [IMAGES.medalFront, "3D Solid Metal Medal", "Dual-sided gold Farmers Day crest with green satin ribbon", "3D Die-Cast"],
    [IMAGES.keychain, "Custom Keychain", "RunnerUp keepsake keychain packed inside every finisher box", "Included"],
    [IMAGES.magnet, "Collectible Fridge Magnet", "Rectangular keepsake magnet packed with your medal kit", "Bonus Gift"],
    [IMAGES.hoodie, "Premium Hoodie", "Heavyweight RunnerUp hoodie awarded to Top 3 podium winners", "Top 3 Award"],
    [IMAGES.certificate, "Bib & QR E-Certificate", "Personalized Digital Race Bib + QR-verified finisher certificate", "QR Verified"],
    [IMAGES.delivery, "Free Pan-India Courier", "100% free tracked doorstep delivery across all Indian pincodes", "₹0 Shipping"],
  ];

  const cards = items
    .map(
      ([img, t, d, badge]) => `
    <!--[if mso]><td width="50%" valign="top" style="padding:5px;"><![endif]-->
    <div class="kit-col" style="display:inline-block;width:100%;max-width:265px;vertical-align:top;padding:5px;text-align:left;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${cardBg};border:1px solid ${border};border-radius:12px;">
        <tr>
          <td width="56" valign="middle" style="padding:12px 6px 12px 12px;">
            <img src="${img}" alt="${t}" width="44" height="44" style="display:block;width:44px;height:44px;object-fit:contain;border-radius:8px;"/>
          </td>
          <td valign="middle" style="padding:11px 12px 11px 6px;">
            <div style="font-size:13px;font-weight:800;color:${titleCol};line-height:1.3;">${t}</div>
            <div style="font-size:11.5px;color:${descCol};line-height:1.4;margin-top:2px;">${d}</div>
            <div style="margin-top:5px;">
              <span style="display:inline-block;background:${pillBg};color:${pillCol};font-size:9.5px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;padding:2px 7px;border-radius:4px;">${badge}</span>
            </div>
          </td>
        </tr>
      </table>
    </div>
    <!--[if mso]></td><![endif]-->`,
    )
    .join("");

  return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
    <tr>
      <td align="center" style="font-size:0;padding:0;">
        ${cards}
      </td>
    </tr>
  </table>`;
}

function confirmationRowsTable(
  bibNumber: string,
  distance: string,
  amountLabel: string,
  dark: boolean,
): string {
  const bg = dark ? "#111922" : "#ffffff";
  const altBg = dark ? "#0d141c" : "#f8fafc";
  const border = dark ? "#243242" : "#e2e8f0";
  const labelCol = dark ? "#94a3b8" : "#64748b";
  const valCol = dark ? "#f8fafc" : "#0b2419";

  const rows: Array<[string, string, string?]> = [
    ["Event", "Farmers Day Virtual Challenge 2026"],
    ["Event Dates", "23–30 December 2026"],
    ["Bib Number", bibNumber, dark ? "#fbbf24" : "#b45309"],
    ["Distance & Mode", `${distance} · Running / Walking / Cycling`],
    ["Payment Status", `Confirmed ✅ (${amountLabel})`, "#16a34a"],
    ["Order ID", "order_FMR_1051"],
  ];

  return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${border};border-radius:12px;overflow:hidden;background:${bg};">
    ${rows
      .map(
        ([k, v, vc], idx) => `
      <tr>
        <td style="padding:10px 14px;background:${idx % 2 === 0 ? altBg : bg};border-bottom:${idx === rows.length - 1 ? "none" : `1px solid ${border}`};width:38%;font-size:12px;color:${labelCol};font-weight:700;">${k}</td>
        <td style="padding:10px 14px;background:${idx % 2 === 0 ? altBg : bg};border-bottom:${idx === rows.length - 1 ? "none" : `1px solid ${border}`};font-size:12.5px;font-weight:800;color:${vc || valCol};">${v}</td>
      </tr>`,
      )
      .join("")}
  </table>`;
}

/* ── DESIGN 1 (CHOSEN & UPGRADED): Dark Obsidian & Gold VIP Showcase ── */
function buildObsidianVip(kind: MailKind, firstName: string, recipientEmail?: string): string {
  const isPromo = kind === "promo";
  const unsubUrl =
    isPromo && recipientEmail
      ? `https://www.runnerup.in/unsubscribe?email=${encodeURIComponent(recipientEmail)}`
      : isPromo
        ? "https://www.runnerup.in/unsubscribe"
        : undefined;

  const actionBlock = isPromo
    ? `<div style="background:linear-gradient(135deg,#0d2e20 0%,#091811 100%);border:1.5px solid #f59e0b;border-radius:16px;padding:22px 18px;text-align:center;margin:20px 0;">
         <div style="font-size:10.5px;font-weight:800;letter-spacing:0.22em;color:#fcd34d;text-transform:uppercase;">
           ✨ Private VIP Early Access · ₹50 OFF
         </div>
         <div style="font-size:22px;font-weight:900;color:#ffffff;line-height:1.25;margin:8px 0 6px;">
           Claim Your Complete Box at <span style="color:#fbbf24;">₹449</span> <span style="font-size:14px;color:#94a3b8;text-decoration:line-through;font-weight:600;">₹499</span>
         </div>
         <div style="font-size:12.5px;color:#d1fae5;line-height:1.55;margin-bottom:14px;">
           Your VIP invite includes priority dispatch for our <strong>3D Medal + Custom Keychain + Collectible Fridge Magnet</strong> + <strong>Free India Shipping</strong> + a shot at the <strong>Top 3 Premium Hoodie</strong>.
         </div>
         <div style="display:inline-block;background:#fbbf24;color:#0b0f14;font-family:monospace;font-size:18px;font-weight:900;letter-spacing:0.22em;padding:9px 24px;border-radius:10px;">
           EARLY100
         </div>
         <div style="margin-top:8px;font-size:11px;color:#fde68a;font-weight:600;">
           Tap below to auto-apply your VIP code at checkout
         </div>
         <div style="margin-top:16px;">
           <a href="${REGISTER_PROMO_URL}" class="cta-btn" style="display:inline-block;background:linear-gradient(135deg,#ff5722,#ea580c);color:#ffffff;text-decoration:none;font-size:14.5px;font-weight:900;padding:14px 30px;border-radius:50px;">
             Unlock My VIP Slot at ₹449 &rarr;
           </a>
         </div>
       </div>`
    : `<div style="margin:18px 0;">${confirmationRowsTable("1051", "10 km", "Rs. 449", true)}</div>`;

  const stepsBlock = isPromo
    ? `<div style="background:#0a1017;border:1px solid #1e293b;border-radius:14px;padding:16px;margin:18px 0;">
         <div style="font-size:11px;font-weight:800;letter-spacing:0.15em;text-transform:uppercase;color:#34d399;margin-bottom:10px;">
           How The Challenge Works
         </div>
         <table width="100%" cellpadding="0" cellspacing="0" border="0">
           <tr>
             <td class="step-col" width="33%" valign="top" style="padding:4px 6px 4px 0;">
               <div style="font-size:11.5px;font-weight:800;color:#fbbf24;">1. Pick Your Distance</div>
               <div style="font-size:11.5px;color:#cbd5e1;line-height:1.45;margin-top:2px;">1.5 km to 21 km — Run, Walk, or Cycle anywhere.</div>
             </td>
             <td class="step-col" width="33%" valign="top" style="padding:4px 6px;">
               <div style="font-size:11.5px;font-weight:800;color:#fbbf24;">2. Move 23–30 Dec</div>
               <div style="font-size:11.5px;color:#cbd5e1;line-height:1.45;margin-top:2px;">Track via Strava, Garmin, NRC, or Apple &amp; submit proof.</div>
             </td>
             <td class="step-col" width="34%" valign="top" style="padding:4px 0 4px 6px;">
               <div style="font-size:11.5px;font-weight:800;color:#fbbf24;">3. Receive Finisher Box</div>
               <div style="font-size:11.5px;color:#cbd5e1;line-height:1.45;margin-top:2px;">Medal, Keychain, Magnet &amp; QR Certificate delivered free.</div>
             </td>
           </tr>
         </table>
       </div>`
    : `<div style="background:#0a1017;border:1px solid #1e293b;border-radius:14px;padding:16px;margin:18px 0;">
         <div style="font-size:11px;font-weight:800;letter-spacing:0.15em;text-transform:uppercase;color:#34d399;margin-bottom:8px;">
           Next Steps Before 23–30 December
         </div>
         <div style="font-size:12.5px;color:#cbd5e1;line-height:1.65;">
           1. Run, walk, or cycle your <strong>10 km</strong> anytime during <strong>23–30 Dec 2026</strong>.<br/>
           2. Record with Strava, Garmin, NRC, Apple Fitness, or any GPS app.<br/>
           3. Upload your activity screenshot in your RunnerUp Dashboard — your Finisher Box dispatches automatically after 30 Dec!
         </div>
       </div>`;

  const primaryUrl = isPromo ? REGISTER_PROMO_URL : EVENT_URL;
  const primaryLabel = isPromo
    ? "Claim VIP Access at ₹449 (EARLY100) &rarr;"
    : "Open Athlete Dashboard &amp; Race Details &rarr;";

  return wrapDoc(
    "Farmers Day Virtual Challenge 2026",
    "#06080c",
    `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;margin:0 auto;background:#0c1118;border:1px solid #1e293b;border-radius:20px;overflow:hidden;">
      <!-- Tricolor top hairline -->
      <tr>
        <td style="padding:0;height:5px;line-height:5px;font-size:0;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="33.33%" height="5" style="background:#FF9933;"></td>
              <td width="33.34%" height="5" style="background:#FFFFFF;"></td>
              <td width="33.33%" height="5" style="background:#138808;"></td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- Hero Showcase -->
      <tr>
        <td class="inner-pad" style="background:radial-gradient(circle at top,#113826,#0c1118 78%);padding:26px 24px 20px;text-align:center;border-bottom:1px solid #1e293b;">
          <div style="display:inline-block;border:1px solid #f59e0b;background:rgba(245,158,11,0.12);border-radius:50px;padding:5px 14px;font-size:10px;font-weight:800;letter-spacing:0.18em;color:#fbbf24;text-transform:uppercase;">
            ${isPromo ? "✨ VIP Early Access Invitation" : "✅ Official Registration Confirmed"}
          </div>
          <h1 class="hero-title" style="margin:12px 0 8px;font-size:24px;line-height:1.2;font-weight:900;color:#ffffff;">
            ${isPromo ? "You&rsquo;re Invited: Salute India&rsquo;s Farmers &amp; Earn This 3D Medal 🌾" : "Farmers Day Virtual Challenge 2026"}
          </h1>
          <p style="margin:0 0 18px;font-size:13.5px;color:#34d399;font-weight:700;line-height:1.45;">
            Farmers Day Virtual Challenge 2026 &middot; <strong>23–30 December</strong> &middot; Respect the Hands That Feed Us
          </p>

          <!-- Dual-sided medal spotlight -->
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="50%" align="center" style="padding:4px;">
                <div style="background:#080c12;border:1px solid #263344;border-radius:14px;padding:10px 8px;">
                  <img src="${IMAGES.medalFront}" alt="Medal Front Crest" class="medal-img" width="132" style="display:block;width:132px;max-width:100%;height:auto;margin:0 auto;"/>
                  <div style="font-size:10px;color:#fbbf24;font-weight:800;letter-spacing:0.06em;margin-top:6px;">FRONT CREST</div>
                </div>
              </td>
              <td width="50%" align="center" style="padding:4px;">
                <div style="background:#080c12;border:1px solid #263344;border-radius:14px;padding:10px 8px;">
                  <img src="${IMAGES.medalBack}" alt="Medal Back Crest" class="medal-img" width="132" style="display:block;width:132px;max-width:100%;height:auto;margin:0 auto;"/>
                  <div style="font-size:10px;color:#34d399;font-weight:800;letter-spacing:0.06em;margin-top:6px;">LIVE LONG FARMERS</div>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- Main Body -->
      <tr>
        <td class="inner-pad" style="padding:24px 24px 22px;">
          <p style="margin:0 0 10px;font-size:16px;color:#ffffff;font-weight:700;">
            Hi ${firstName},
          </p>
          <p style="margin:0;font-size:13.5px;color:#cbd5e1;line-height:1.65;">
            ${
              isPromo
                ? "Before public promotions go full blast, you&rsquo;ve received <strong>VIP Early Access</strong> to our most meaningful year-end challenge yet — the <strong>Farmers Day Virtual Challenge 2026 (23–30 December)</strong>.<br/><br/>Pick your own pace — <strong>1.5 km, 3 km, 5 km, 10 km, or 21 km</strong> (Run, Walk, or Cycle anywhere in India) — finish the year strong, and claim our heavyweight dual-sided collector&rsquo;s medal box delivered free to your doorstep."
                : "Welcome to the starting line of the <strong>Farmers Day Virtual Challenge 2026</strong>! Your payment is verified and your personalized Bib + official Finisher Box reservation is confirmed."
            }
          </p>

          ${actionBlock}

          <div style="font-size:11px;font-weight:800;letter-spacing:0.15em;text-transform:uppercase;color:#fbbf24;margin:18px 0 8px;">
            🏅 Complete Finisher Box &amp; Podium Perks
          </div>
          ${kitRowsHtml(true)}

          ${stepsBlock}

          <div style="text-align:center;margin:22px 0 8px;">
            <a href="${primaryUrl}" class="cta-btn" style="display:inline-block;background:linear-gradient(135deg,#ff5722,#ea580c);color:#ffffff;text-decoration:none;font-size:14.5px;font-weight:900;padding:14px 32px;border-radius:50px;">
              ${primaryLabel}
            </a>
            ${
              isPromo
                ? `<div style="margin-top:12px;">
                     <a href="${EVENT_URL}" style="font-size:12.5px;color:#34d399;font-weight:700;text-decoration:underline;">
                       View Medal Details, Distances &amp; FAQs &rarr;
                     </a>
                   </div>`
                : ""
            }
          </div>
        </td>
      </tr>

      <!-- Footer -->
      <tr>
        <td style="background:#080c12;border-top:1px solid #1e293b;padding:18px 20px;text-align:center;">
          ${footerContacts(true, unsubUrl)}
        </td>
      </tr>
    </table>`,
  );
}

/* ── DESIGN 2: Heritage Harvest Editorial Card ── */
function buildHeritageHarvest(kind: MailKind, firstName: string): string {
  const isPromo = kind === "promo";
  return wrapDoc(
    "Farmers Day Virtual Challenge 2026",
    "#ebe6db",
    `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #d6d0c0;">
      <tr>
        <td class="inner-pad" style="background:#0a2e1f;padding:26px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td valign="middle" style="padding-right:12px;">
                <span style="display:inline-block;background:#d97706;color:#ffffff;font-size:10px;font-weight:800;letter-spacing:0.18em;padding:4px 12px;border-radius:4px;text-transform:uppercase;">
                  ${isPromo ? "Registrations Open" : "Entry Confirmed"}
                </span>
                <h1 class="hero-title" style="margin:10px 0 8px;font-size:22px;line-height:1.2;color:#ffffff;font-weight:900;">
                  Farmers Day Virtual Challenge 2026
                </h1>
                <p style="margin:0;font-size:13px;color:#bbf7d0;line-height:1.5;">
                  <em>&ldquo;Respect the Hands That Feed Us&rdquo;</em><br/>
                  <strong>23–30 December 2026</strong> &middot; Pan-India
                </p>
              </td>
              <td width="115" align="right" valign="middle">
                <img src="${IMAGES.medalFront}" alt="Farmers Day Medal" width="110" style="display:block;width:110px;height:auto;"/>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td class="inner-pad" style="padding:24px 26px;">
          <p style="margin:0 0 12px;font-size:15.5px;color:#0f172a;">Dear <strong>${firstName}</strong>,</p>
          <p style="margin:0 0 18px;font-size:13.5px;color:#475569;line-height:1.65;">
            ${
              isPromo
                ? "Step onto your road, park, or treadmill between <strong>23–30 December</strong> to celebrate National Farmers Day! Every verified finisher gets the complete kit delivered free across India."
                : "Thank you for joining the <strong>Farmers Day Virtual Challenge 2026</strong>! Your payment is confirmed and your kit slot is reserved."
            }
          </p>
          ${
            isPromo
              ? `<div style="background:#fffbeb;border:2px dashed #d97706;border-radius:12px;padding:14px 16px;margin-bottom:20px;text-align:center;">
                   <div style="font-size:12px;color:#92400e;font-weight:800;">EXCLUSIVE ₹50 OFF CODE · FINAL ENTRY ₹449</div>
                   <div style="margin-top:8px;"><span style="display:inline-block;background:#0a2e1f;color:#fbbf24;font-family:monospace;font-size:16px;font-weight:900;letter-spacing:0.15em;padding:7px 18px;border-radius:8px;">EARLY100</span></div>
                 </div>`
              : `<div style="margin-bottom:20px;">${confirmationRowsTable("1051", "10 km", "Rs. 449", false)}</div>`
          }
          ${kitRowsHtml(false)}
          <div style="text-align:center;margin:24px 0 4px;">
            <a href="${isPromo ? REGISTER_PROMO_URL : EVENT_URL}" class="cta-btn" style="display:inline-block;background:#0a2e1f;color:#ffffff;text-decoration:none;font-size:14px;font-weight:800;padding:14px 30px;border-radius:10px;border-bottom:3px solid #d97706;">
              ${isPromo ? "Register With Code EARLY100 (₹449) &rarr;" : "View Challenge &amp; Upload Proof &rarr;"}
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 20px;text-align:center;">
          ${footerContacts(false)}
        </td>
      </tr>
    </table>`,
  );
}

/* ── DESIGN 3: Athletic Race Pass / Boarding Ticket ── */
function buildRacePassTicket(kind: MailKind, firstName: string): string {
  const isPromo = kind === "promo";
  return wrapDoc(
    "Farmers Day Race Pass",
    "#0f172a",
    `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;">
      <tr>
        <td class="inner-pad" style="background:linear-gradient(90deg,#064e3b,#0f172a);padding:20px 24px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td>
                <div style="font-size:10px;font-weight:800;letter-spacing:0.22em;color:#fbbf24;text-transform:uppercase;">RUNNERUP OFFICIAL PASS</div>
                <div style="font-size:20px;font-weight:900;color:#ffffff;margin-top:4px;">FARMERS DAY 2026</div>
              </td>
              <td align="right">
                <div style="background:rgba(255,255,255,0.1);border:1px solid rgba(251,191,36,0.5);border-radius:10px;padding:6px 10px;text-align:center;">
                  <div style="font-size:9px;color:#fcd34d;font-weight:700;">WINDOW</div>
                  <div style="font-size:12px;color:#ffffff;font-weight:900;">23–30 DEC</div>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td class="inner-pad" style="background:#fffdf5;padding:20px 24px;border-bottom:2px dashed #cbd5e1;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td valign="middle" style="padding-right:10px;">
                <div style="font-size:11px;font-weight:800;color:#15803d;text-transform:uppercase;">${isPromo ? "VIP Voucher Inside" : "Verified Bib"}</div>
                <div style="font-size:24px;font-weight:900;color:#0f172a;font-family:monospace;margin:4px 0;">${isPromo ? "EARLY100" : "BIB #1051"}</div>
                <div style="font-size:12.5px;color:#475569;line-height:1.45;">
                  ${isPromo ? `Hi <strong>${firstName}</strong>, save <strong>₹50 OFF</strong> (enter at <strong>₹449</strong>).` : `Hi <strong>${firstName}</strong>, your <strong>10 km</strong> spot (Rs. 449) is confirmed!`}
                </div>
              </td>
              <td width="95" align="right" valign="middle">
                <img src="${IMAGES.medalFront}" alt="Medal" width="90" style="display:block;width:90px;height:auto;"/>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td class="inner-pad" style="padding:20px 24px;">
          ${isPromo ? "" : `<div style="margin-bottom:18px;">${confirmationRowsTable("1051", "10 km", "Rs. 449", false)}</div>`}
          ${kitRowsHtml(false)}
          <div style="text-align:center;margin:22px 0 6px;">
            <a href="${isPromo ? REGISTER_PROMO_URL : EVENT_URL}" class="cta-btn" style="display:inline-block;background:linear-gradient(135deg,#ea580c,#dc2626);color:#ffffff;text-decoration:none;font-size:14.5px;font-weight:900;padding:14px 32px;border-radius:12px;">
              ${isPromo ? "Redeem EARLY100 &amp; Get Race Pass &rarr;" : "Download Bib &amp; Dashboard &rarr;"}
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="background:#f1f5f9;padding:16px 20px;text-align:center;">
          ${footerContacts(false)}
        </td>
      </tr>
    </table>`,
  );
}

/* ── DESIGN 4: Saffron & Emerald Sunrise Celebration ── */
function buildSunriseFlagship(kind: MailKind, firstName: string): string {
  const isPromo = kind === "promo";
  return wrapDoc(
    "Farmers Day Virtual Challenge 2026",
    "#f8fafc",
    `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr>
        <td class="inner-pad" style="background:linear-gradient(135deg,#f59e0b 0%,#15803d 55%,#064e3b 100%);padding:26px;text-align:center;">
          <div style="font-size:11px;font-weight:900;letter-spacing:0.2em;color:#fef3c7;text-transform:uppercase;">🇮🇳 Respect the Hands That Feed Us</div>
          <h1 class="hero-title" style="margin:8px 0 6px;font-size:24px;font-weight:900;color:#ffffff;line-height:1.2;">RUN FOR INDIA&rsquo;S FARMERS</h1>
          <p style="margin:0 0 16px;font-size:13.5px;color:#ecfdf5;font-weight:600;">Farmers Day Virtual Challenge &middot; 23–30 December 2026</p>
          <img src="${IMAGES.medalFront}" alt="3D Medal" width="136" style="display:block;width:136px;height:auto;margin:0 auto;"/>
        </td>
      </tr>
      <tr>
        <td class="inner-pad" style="padding:24px 26px;">
          <p style="margin:0 0 12px;font-size:16px;color:#0f172a;">Hey <strong>${firstName}</strong> 👋</p>
          <p style="margin:0 0 18px;font-size:14px;color:#334155;line-height:1.65;">
            ${isPromo ? "Join runners, walkers &amp; cyclists nationwide this <strong>23–30 December 2026</strong>! Complete <strong>1.5 km to 21 km</strong> from your city and receive our dual-sided gold medal kit." : "Your registration and payment for the <strong>Farmers Day Virtual Challenge 2026</strong> are officially confirmed!"}
          </p>
          ${isPromo ? `<div style="background:linear-gradient(90deg,#fef3c7,#ecfdf5);border:1px solid #f59e0b;border-radius:14px;padding:16px;text-align:center;margin-bottom:20px;"><div style="font-size:12.5px;font-weight:800;color:#065f46;">Early Community Offer: Save ₹50 Today!</div><div style="font-size:19px;font-weight:900;color:#0f172a;margin:4px 0;">Pay ₹449 with <span style="background:#064e3b;color:#fde047;padding:3px 10px;border-radius:6px;font-family:monospace;">EARLY100</span></div></div>` : `<div style="margin-bottom:20px;">${confirmationRowsTable("1051", "10 km", "Rs. 449", false)}</div>`}
          ${kitRowsHtml(false)}
          <div style="text-align:center;margin:24px 0 8px;">
            <a href="${isPromo ? REGISTER_PROMO_URL : EVENT_URL}" class="cta-btn" style="display:inline-block;background:linear-gradient(135deg,#ff5722,#f97316);color:#ffffff;text-decoration:none;font-size:15px;font-weight:800;padding:14px 34px;border-radius:50px;">
              ${isPromo ? "Join Now at ₹449 &rarr;" : "Go to Event &amp; Dashboard &rarr;"}
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="background:#f1f5f9;border-top:1px solid #e2e8f0;padding:18px 20px;text-align:center;">
          ${footerContacts(false)}
        </td>
      </tr>
    </table>`,
  );
}

/* ── DESIGN 5: Minimalist Emerald & Brass Bento ── */
function buildEmeraldBento(kind: MailKind, firstName: string): string {
  const isPromo = kind === "promo";
  return wrapDoc(
    "Farmers Day Virtual Challenge 2026",
    "#e5e7eb",
    `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #d1d5db;">
      <tr>
        <td style="padding:18px 22px;border-bottom:1px solid #e5e7eb;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="font-size:15px;font-weight:900;color:#0b2419;letter-spacing:0.06em;">RUNNERUP.IN</td>
              <td align="right" style="font-size:11px;font-weight:800;color:#059669;background:#ecfdf5;border:1px solid #a7f3d0;padding:4px 10px;border-radius:50px;">
                ${isPromo ? "23–30 DEC 2026" : "BIB #1051"}
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td class="inner-pad" style="padding:24px;">
          <h1 class="hero-title" style="margin:0 0 8px;font-size:22px;font-weight:900;color:#111827;">Farmers Day Virtual Challenge 2026</h1>
          <p style="margin:0 0 18px;font-size:14px;color:#4b5563;line-height:1.6;">
            Hi <strong>${firstName}</strong>, ${isPromo ? "you&rsquo;re invited to run, walk, or cycle from anywhere in India between <strong>23–30 December 2026</strong>." : "your registration is confirmed! Here is your official entry summary."}
          </p>
          ${
            isPromo
              ? `<div style="background:#0b2419;border-radius:14px;padding:18px;text-align:center;margin-bottom:16px;"><img src="${IMAGES.medalFront}" alt="Medal" width="118" style="display:block;width:118px;height:auto;margin:0 auto 10px;"/><div style="font-size:18px;font-weight:900;color:#ffffff;">Code <span style="color:#fbbf24;font-family:monospace;">EARLY100</span> &middot; Join at ₹449</div></div>`
              : `<div style="margin-bottom:14px;">${confirmationRowsTable("1051", "10 km", "Rs. 449", false)}</div>`
          }
          ${kitRowsHtml(false)}
          <div style="text-align:center;margin:22px 0 4px;">
            <a href="${isPromo ? REGISTER_PROMO_URL : EVENT_URL}" class="cta-btn" style="display:inline-block;background:#ea580c;color:#ffffff;text-decoration:none;font-size:14px;font-weight:800;padding:13px 30px;border-radius:10px;">
              ${isPromo ? "Lock Your Spot at ₹449 (EARLY100)" : "View Challenge Details"}
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:16px 20px;text-align:center;">
          ${footerContacts(false)}
        </td>
      </tr>
    </table>`,
  );
}

export function renderMailDesignHtml(
  designId: MailDesignId,
  kind: MailKind,
  firstName = "Sourav",
  recipientEmail?: string,
): string {
  switch (designId) {
    case "obsidian-vip":
      return buildObsidianVip(kind, firstName, recipientEmail);
    case "heritage-harvest":
      return buildHeritageHarvest(kind, firstName);
    case "race-pass-ticket":
      return buildRacePassTicket(kind, firstName);
    case "sunrise-flagship":
      return buildSunriseFlagship(kind, firstName);
    case "emerald-bento":
      return buildEmeraldBento(kind, firstName);
  }
}
