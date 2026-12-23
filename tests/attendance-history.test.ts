import assert from "node:assert/strict";
import { it } from "node:test";
import { attendanceHistoryLink, businessDate, readAttendanceFilters } from "../src/modules/attendance/history-filters.ts";

it("uses the gym business date across midnight and daylight saving", () => {
  assert.equal(businessDate("Asia/Kolkata", new Date("2026-12-22T20:00:00Z")), "2026-12-23");
  assert.equal(businessDate("America/New_York", new Date("2026-03-08T04:30:00Z")), "2026-03-07");
});

it("bounds history reads and rejects invalid or future date ranges", () => {
  const today = "2026-12-23";
  assert.equal(readAttendanceFilters({}, today).from, "2026-11-24");
  assert.equal(readAttendanceFilters({ from: "2026-01-01", to: today }, today).invalidRange, true);
  assert.equal(readAttendanceFilters({ to: "2026-12-24" }, today).invalidRange, true);
  assert.equal(readAttendanceFilters({ from: "2026-02-30" }, today).invalidRange, true);
});

it("validates the composite history cursor and preserves its timestamp through query encoding", () => {
  const beforeAt = "2026-12-22T18:30:00+05:30";
  const beforeId = "11111111-1111-4111-8111-111111111111";
  const link = attendanceHistoryLink("/attendance", { q: "A&B", beforeAt, beforeId });
  const params = Object.fromEntries(new URL(link, "https://gymfox.example").searchParams.entries());
  assert.equal(params.q, "A&B");
  assert.deepEqual(readAttendanceFilters(params, "2026-12-23").cursor, { at: beforeAt, id: beforeId });
  assert.equal(readAttendanceFilters({ beforeAt, beforeId: "bad-id" }, "2026-12-23").cursor, null);
});
