import { z } from "zod";

export const checkInSchema = z.object({
  codeOrToken: z.string().trim().min(2, "Enter a member code or scan QR token").max(160),
  method: z.enum(["qr", "rfid", "manual"]),
});

export type CheckInInput = z.infer<typeof checkInSchema>;

export interface AttendanceLogRecord {
  id: string;
  memberCode: string;
  memberName: string;
  method: "qr" | "rfid" | "manual";
  checkInAt: string;
  memberStatus: "active" | "expiring";
}
