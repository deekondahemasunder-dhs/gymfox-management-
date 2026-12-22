import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AttendanceManager } from "@/modules/attendance/components/attendance-manager";
import type { AttendanceLogRecord } from "@/modules/attendance/schemas";

const PREVIEW_LOGS: AttendanceLogRecord[] = [
  {
    id: "att-1",
    memberCode: "GF-1041",
    memberName: "Priya N",
    method: "qr",
    checkInAt: "06:42 AM",
    memberStatus: "active",
  },
  {
    id: "att-2",
    memberCode: "GF-1042",
    memberName: "Rahul Kumar",
    method: "qr",
    checkInAt: "07:15 AM",
    memberStatus: "active",
  },
  {
    id: "att-3",
    memberCode: "GF-1038",
    memberName: "Anil Reddy",
    method: "manual",
    checkInAt: "08:05 AM",
    memberStatus: "expiring",
  },
];

export default async function AttendancePage() {
  let logs: AttendanceLogRecord[] = PREVIEW_LOGS;

  if (isSupabaseConfigured()) {
    const ctx = await getAuthContext();
    const activeGym = ctx?.memberships[0];
    if (activeGym) {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase
        .from("attendance_logs")
        .select("id, method, check_in_at, members(member_code, full_name, status)")
        .eq("gym_id", activeGym.gymId)
        .order("check_in_at", { ascending: false })
        .limit(50);

      logs = (data ?? []).map((row) => {
        const m = Array.isArray(row.members) ? row.members[0] : row.members;
        return {
          id: row.id as string,
          memberCode: (m?.member_code as string | undefined) ?? "GF-0000",
          memberName: (m?.full_name as string | undefined) ?? "Member",
          method: row.method as "qr" | "rfid" | "manual",
          checkInAt: new Date(row.check_in_at as string).toLocaleTimeString(
            "en-IN",
            { hour: "2-digit", minute: "2-digit" },
          ),
          memberStatus:
            (m?.status as "active" | "expiring" | undefined) === "expiring"
              ? "expiring"
              : "active",
        };
      });
    }
  }

  return <AttendanceManager initialLogs={logs} />;
}
