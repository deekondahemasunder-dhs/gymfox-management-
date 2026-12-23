import { z } from "zod";

export const checkInSchema = z.object({
  codeOrToken: z.string().trim().min(2, "Enter a member code or scan QR token").max(160),
  method: z.enum(["qr", "rfid", "manual"]),
  requestId: z.uuid(),
  reason: z.string().trim().max(250).optional(),
});

export type CheckInInput = z.infer<typeof checkInSchema>;

export interface AttendanceLogRecord {
  id: string;
  memberCode: string;
  memberName: string;
  method: "qr" | "rfid" | "manual";
  checkInAt: string;
  memberStatus?: string;
  branchName?: string;
  photoUrl?: string;
}
