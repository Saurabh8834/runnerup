export const KINETIC_UNLOCK_TIMESTAMP_MS = new Date("2026-12-21T18:00:00+05:30").getTime();

/**
 * Explicit admin permission toggle for releasing Kinetic Run digital bibs and certificates.
 * Enabled by Sourav at 21 Dec 2026 6:00 PM IST.
 */
export const IS_KINETIC_ASSETS_RELEASED =
  process.env.NEXT_PUBLIC_KINETIC_ASSETS_RELEASED !== "false";

export function isKineticAssetsUnlocked(): boolean {
  return IS_KINETIC_ASSETS_RELEASED && Date.now() >= KINETIC_UNLOCK_TIMESTAMP_MS;
}

export const KINETIC_LEADERBOARD_QR_URL =
  "https://www.runnerup.in/leaderboard?event=kinetic-run-virtual-challenge-2026";
