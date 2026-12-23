import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingSkeleton } from "@/components/feedback/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isPreviewMode, requireWorkspaceRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AttendanceManager } from "@/modules/attendance/components/attendance-manager";
import { AttendanceLive } from "@/modules/attendance/components/attendance-live";
import { BranchQrPanel } from "@/modules/attendance/components/branch-qr-panel";
import { readVisits, toOwnerVisitRecords } from "@/modules/attendance/history";
import { businessDate, readAttendanceFilters, attendanceHistoryLink, type AttendanceSearch } from "@/modules/attendance/history-filters";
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

async function AttendanceContent({ searchParams }: { searchParams: Promise<AttendanceSearch> }) {
  if (isPreviewMode()) {
    return <AttendanceManager initialLogs={PREVIEW_LOGS} initialCount={PREVIEW_LOGS.length} timezone="Asia/Kolkata" isPreview />;
  }

  const active = await requireWorkspaceRole(["gym_owner", "branch_manager", "staff", "trainer"]);
  if (!active) redirect("/login");

  const supabase = await createSupabaseServerClient();
  const [params, gym, branchResult] = await Promise.all([
    searchParams,
    supabase.from("gyms").select("timezone").eq("id", active.gymId).single(),
    supabase.from("branches").select("id, name, status").eq("gym_id", active.gymId).order("name"),
  ]);
  if (gym.error || !gym.data?.timezone || branchResult.error) {
    return <p role="alert" className="text-sm">Attendance workspace is unavailable. Try again shortly.</p>;
  }

  const timezone = gym.data.timezone as string;
  const today = businessDate(timezone);
  const filters = readAttendanceFilters(params, today);
  const branches = branchResult.data ?? [];
  const selectedBranch = active.branchId ?? branches.find((branch) => branch.id === params.branch)?.id ?? null;
  const showLive = !filters.cursor && filters.from <= today && today <= filters.to;
  const qrBranches = ["gym_owner", "branch_manager"].includes(active.role)
    ? branches.filter((branch) => branch.status === "active") : [];

  const [history, count, topic] = await Promise.all([
    readVisits(supabase, { gym: active.gymId, branch: selectedBranch, ...filters }),
    supabase.rpc("count_attendance_today", { p_gym_id: active.gymId, p_branch_id: selectedBranch }),
    showLive
      ? supabase.rpc("attendance_live_topic", { p_gym: active.gymId, p_branch: selectedBranch })
      : Promise.resolve({ data: null }),
  ]);
  const logs = await toOwnerVisitRecords(supabase, active.gymId, timezone, history.visits);
  const filtersForLink = {
    branch: selectedBranch,
    from: filters.from,
    to: filters.to,
    q: filters.search,
  };

  return (
    <div className="space-y-5">
      <form action="/attendance" method="get" className="grid items-end gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="space-y-1">
          <Label htmlFor="attendance-branch">Branch</Label>
          <select id="attendance-branch" name="branch" defaultValue={selectedBranch ?? ""}
            className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm">
            {active.branchId === null ? <option value="">All branches</option> : null}
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="attendance-search">Member name or code</Label>
          <Input id="attendance-search" name="q" defaultValue={filters.search} maxLength={60} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="attendance-from">From</Label>
          <Input id="attendance-from" name="from" type="date" defaultValue={filters.from} max={today} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="attendance-to">Through</Label>
          <Input id="attendance-to" name="to" type="date" defaultValue={filters.to} max={today} />
        </div>
        <Button type="submit">Filter attendance</Button>
      </form>
      {filters.invalidRange ? <p role="status" className="text-sm">Choose a range up to 93 days ending today or earlier.</p> : null}
      {showLive ? <AttendanceLive topic={typeof topic.data === "string" ? topic.data : null} /> : null}
      <AttendanceManager
        initialLogs={logs}
        initialCount={count.error || typeof count.data !== "number" ? null : count.data}
        timezone={timezone}
        historyUnavailable={!history.ok}
        isPreview={false}
      />
      {history.next || filters.cursor ? (
        <nav aria-label="Attendance pages" className="flex flex-wrap gap-2">
          {filters.cursor ? <Link className={buttonVariants({ variant: "outline" })}
            href={attendanceHistoryLink("/attendance", filtersForLink)}>First page</Link> : null}
          {history.next ? <Link className={buttonVariants({ variant: "outline" })}
            href={attendanceHistoryLink("/attendance", {
              ...filtersForLink, beforeAt: history.next.at, beforeId: history.next.id,
            })}>Older visits</Link> : null}
        </nav>
      ) : null}
      {qrBranches.length > 0 ? <BranchQrPanel branches={qrBranches} /> : null}
    </div>
  );
}

export default function AttendancePage({ searchParams }: { searchParams: Promise<AttendanceSearch> }) {
  return (
    <Suspense fallback={<LoadingSkeleton className="h-64 rounded-xl" />}>
      <AttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}
