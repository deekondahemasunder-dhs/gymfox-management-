import { createHmac, timingSafeEqual } from "node:crypto";

export interface QrPayload {
  memberCode: string;
  ts: number;
  sig: string;
}

/** Generate a compact signed QR token: `GFQR:<memberCode>:<unixSec>:<sig16>`. */
export function generateMemberQrToken(
  memberCode: string,
  secret: string,
  timestampSec: number = Math.floor(Date.now() / 1000),
): string {
  const payload = `${memberCode}:${timestampSec}`;
  const sig = createHmac("sha256", secret)
    .update(payload, "utf8")
    .digest("hex")
    .slice(0, 16);
  return `GFQR:${memberCode}:${timestampSec}:${sig}`;
}

/** Verify a signed QR token and check TTL (default 120s window). */
export function verifyMemberQrToken(
  token: string,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
  maxAgeSec: number = 120,
): { valid: boolean; memberCode?: string; reason?: string } {
  const parts = token.trim().split(":");
  if (parts.length !== 4 || parts[0] !== "GFQR") {
    return { valid: false, reason: "Invalid QR format" };
  }

  const [, memberCode, tsRaw, sig] = parts;
  const ts = Number(tsRaw);
  if (!memberCode || !Number.isFinite(ts)) {
    return { valid: false, reason: "Malformed QR payload" };
  }

  if (Math.abs(nowSec - ts) > maxAgeSec) {
    return { valid: false, reason: "QR code expired. Please refresh pass." };
  }

  const expected = createHmac("sha256", secret)
    .update(`${memberCode}:${ts}`, "utf8")
    .digest("hex")
    .slice(0, 16);

  const actualBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (
    actualBuf.length !== expectedBuf.length ||
    !timingSafeEqual(actualBuf, expectedBuf)
  ) {
    return { valid: false, reason: "Invalid QR signature" };
  }

  return { valid: true, memberCode };
}

/** Prevent duplicate check-ins within a cooldown window (default 15 minutes). */
export function isDuplicateCheckIn(
  lastCheckInIso: string | null | undefined,
  nowMs: number = Date.now(),
  cooldownMs: number = 15 * 60_000,
): boolean {
  if (!lastCheckInIso) return false;
  const lastMs = new Date(lastCheckInIso).getTime();
  if (!Number.isFinite(lastMs)) return false;
  return nowMs - lastMs < cooldownMs;
}
