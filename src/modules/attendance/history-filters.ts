import { z } from "zod";

export type AttendanceSearch = Record<string, string | string[] | undefined>;
const cursorSchema = z.object({
  at: z.iso.datetime({ offset: true }),
  id: z.uuid(),
});

export function businessDate(timezone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"].map((part) => parts.find((item) => item.type === part)?.value).join("-");
}

export function addBusinessDays(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

export function readAttendanceFilters(params: AttendanceSearch, today: string) {
  const from = z.iso.date().safeParse(params.from);
  const to = z.iso.date().safeParse(params.to);
  const search = z.string().trim().max(60).safeParse(params.q);
  const cursor = cursorSchema.safeParse({ at: params.beforeAt, id: params.beforeId });
  const end = to.success ? to.data : today;
  const start = from.success ? from.data : addBusinessDays(end, -29);
  const validDates = (!params.from || from.success) && (!params.to || to.success)
    && start >= "1900-01-01" && start <= end && end <= today && addBusinessDays(end, -92) <= start;
  return {
    from: validDates ? start : addBusinessDays(today, -29),
    to: validDates ? end : today,
    search: search.success ? search.data : "",
    cursor: validDates && cursor.success ? cursor.data : null,
    invalidRange: !validDates,
  };
}

export function attendanceHistoryLink(path: string, params: Record<string, string | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  return query.size > 0 ? `${path}?${query.toString()}` : path;
}
