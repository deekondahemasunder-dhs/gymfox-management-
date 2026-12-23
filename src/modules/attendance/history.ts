import "server-only";
import { z } from "zod";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AttendanceLogRecord } from "./schemas";

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;
const visitSchema = z.object({
  id: z.uuid(),
  check_in_at: z.iso.datetime({ offset: true }),
  check_out_at: z.iso.datetime({ offset: true }).nullable(),
  method: z.enum(["qr", "rfid", "manual"]),
  member_id: z.uuid(),
  member_name: z.string().nullable(),
  member_code: z.string().nullable(),
  member_status: z.string().nullable(),
  photo_path: z.string().nullable(),
  member_branch_id: z.uuid().nullable(),
  branch_name: z.string(),
});

export const attendanceSummarySchema = z.array(z.object({
  member_id: z.uuid(),
  business_date: z.iso.date(),
  visits_this_month: z.number().int().nonnegative(),
  streak_days: z.number().int().nonnegative(),
  expiry_date: z.iso.date().nullable(),
})).max(1);

type Visit = z.infer<typeof visitSchema>;
const pageSize = 30;
const scopedPhoto = (visit: Visit, gym: string) => {
  const path = visit.photo_path;
  if (!path) return null;
  const items = path.split("/");
  if (items.some((item) => !item || item === ".." || item === "." || /[%\\]/.test(item))) return null;
  if (items[0] !== gym) return null;
  if (items.length === 4 && items[1] === "members" && items[2] === visit.member_id) return path;
  if (items.length === 5 && items[1] === visit.member_branch_id && items[2] === "members" && items[3] === visit.member_id) {
    return path;
  }
  return null;
};

export async function readVisits(supabase: Client, args: {
  gym: string;
  branch?: string | null;
  member?: string;
  from: string;
  to: string;
  search?: string;
  cursor?: { at: string; id: string } | null;
}) {
  const { data, error } = await supabase.rpc("list_attendance_visits", {
    p_gym: args.gym,
    p_branch: args.branch ?? null,
    p_member: args.member ?? null,
    p_from: args.from,
    p_to: args.to,
    p_search: args.search || null,
    p_before_at: args.cursor?.at ?? null,
    p_before_id: args.cursor?.id ?? null,
    p_limit: pageSize + 1,
  });
  const parsed = z.array(visitSchema).safeParse(data);
  if (error || !parsed.success) return { ok: false as const, visits: [], next: null };
  const visits = parsed.data.slice(0, pageSize);
  const last = visits.at(-1);
  return {
    ok: true as const,
    visits,
    next: parsed.data.length > pageSize && last ? { at: last.check_in_at, id: last.id } : null,
  };
}

export async function toOwnerVisitRecords(
  supabase: Client, gym: string, timezone: string, visits: Visit[],
): Promise<AttendanceLogRecord[]> {
  const paths = new Set(visits.map((visit) => scopedPhoto(visit, gym)).filter((path): path is string => path !== null));
  const urls = new Map<string, string>();
  if (paths.size > 0) {
    const { data } = await supabase.storage.from("gym-private").createSignedUrls(Array.from(paths), 90);
    for (const item of data ?? []) {
      if (item.path && item.signedUrl && !item.error) urls.set(item.path, item.signedUrl);
    }
  }
  const displayTime = new Intl.DateTimeFormat("en-IN", {
    timeZone: timezone, dateStyle: "medium", timeStyle: "short",
  });
  return visits.map((visit) => ({
    id: visit.id,
    memberCode: visit.member_code ?? "",
    memberName: visit.member_name ?? "Member",
    branchName: visit.branch_name,
    photoUrl: urls.get(scopedPhoto(visit, gym) ?? ""),
    method: visit.method,
    checkInAt: displayTime.format(new Date(visit.check_in_at)),
    memberStatus: visit.member_status ?? undefined,
  }));
}
