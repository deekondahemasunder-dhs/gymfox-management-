import { buildSafeCsv } from "../../lib/security/sanitize.ts";
import type { MemberRecord, MemberStatus } from "./schemas.ts";

/** Add durationDays to an ISO YYYY-MM-DD start date and return YYYY-MM-DD. */
export function calculateSubscriptionEndDate(
  startDateIso: string,
  durationDays: number,
): string {
  const base = new Date(`${startDateIso}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + Math.max(1, durationDays));
  return base.toISOString().slice(0, 10);
}

/** Classify member status based on subscription end date and freeze flag. */
export function classifyMemberStatus(
  endDateIso: string,
  isFrozen: boolean,
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
): MemberStatus {
  if (isFrozen) return "frozen";
  const endMs = new Date(`${endDateIso}T00:00:00Z`).getTime();
  const refMs = new Date(`${referenceDateIso}T00:00:00Z`).getTime();
  const diffDays = Math.ceil((endMs - refMs) / 86_400_000);
  if (diffDays < 0) return "expired";
  if (diffDays <= 7) return "expiring";
  return "active";
}

/** Build a formula-injection-safe CSV export string for member records. */
export function exportMembersToCsv(members: MemberRecord[]): string {
  return buildSafeCsv(
    [
      "Member Code",
      "Full Name",
      "Phone",
      "Email",
      "Plan",
      "Expiry Date",
      "Payment Status",
      "Membership Status",
    ],
    members.map((m) => [
      m.memberCode,
      m.fullName,
      m.phone,
      m.email ?? "",
      m.planName,
      m.endDate,
      m.paymentStatus,
      m.status,
    ]),
  );
}
