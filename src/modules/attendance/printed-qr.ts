import { z } from "zod";

export const CHECK_IN_PATH = "/check-in";
export const PRINTED_SCAN_STORAGE = "gymfox-attendance-scan";
export const printedHandle = z.string().regex(/^gfa1_[0-9a-f]{32}$/);

export const printedCheckInSchema = z.strictObject({
  handle: printedHandle,
  requestId: z.uuid(),
});

export const attendanceReceiptSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("recorded"),
    attendanceId: z.uuid(),
    checkInAt: z.iso.datetime({ offset: true }),
    branchName: z.string(),
    gymName: z.string().optional(),
    memberName: z.string().optional(),
  }),
  z.object({
    status: z.literal("already_checked_in"),
    attendanceId: z.uuid(),
    checkInAt: z.iso.datetime({ offset: true }),
  }),
  z.object({
    status: z.enum(["unavailable", "ineligible", "qr_inactive", "rate_limited", "request_conflict", "reason_required"]),
  }),
]);

export type AttendanceReceipt = z.infer<typeof attendanceReceiptSchema>;

export const branchQrSchema = z.object({
  handle: printedHandle.nullable(),
  branchName: z.string(),
  branchCode: z.string(),
  gymName: z.string(),
  businessCode: z.string(),
});

export type BranchQr = z.infer<typeof branchQrSchema>;

export function readPrintedQr(value: string, origin: string): string | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.origin !== origin || url.pathname !== CHECK_IN_PATH || url.search || url.username || url.password) {
    return null;
  }
  const handle = printedHandle.safeParse(url.hash.slice(1));
  return handle.success ? handle.data : null;
}
