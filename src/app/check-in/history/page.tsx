import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { GymFoxLogo } from "@/components/brand/gymfox-logo";
import { EmptyState, LoadingSkeleton } from "@/components/feedback/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAuthContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { attendanceSummarySchema, readVisits } from "@/modules/attendance/history";
import { addBusinessDays, attendanceHistoryLink, readAttendanceFilters, type AttendanceSearch } from "@/modules/attendance/history-filters";

const path = "/check-in/history";

async function MemberHistory({ searchParams }: { searchParams: Promise<AttendanceSearch> }) {
  const context = await getAuthContext();
  if (!context) redirect("/login?next=%2Fcheck-in%2Fhistory");
  const params = await searchParams;
  const memberships = context.memberships.filter((membership) => membership.role === "member");
  const selected = params.gym === undefined ? memberships[0] : memberships.find((membership) => membership.gymId === params.gym);
  if (!selected) {
    return <EmptyState title="No member attendance available" description="Use the account linked to your gym membership." />;
  }

  const supabase = await createSupabaseServerClient();
  const [summaryResult, gym] = await Promise.all([
    supabase.rpc("member_attendance_summary", { p_gym: selected.gymId }),
    supabase.from("gyms").select("timezone").eq("id", selected.gymId).single(),
  ]);
  const summary = attendanceSummarySchema.safeParse(summaryResult.data);
  if (summaryResult.error || !summary.success || gym.error || !gym.data?.timezone) {
    return <p role="alert" className="text-sm">Attendance is temporarily unavailable.</p>;
  }
  const activity = summary.data[0];
  if (!activity) {
    return <EmptyState title="Member record unavailable" description="Ask the front desk to link your member account." />;
  }

  const filters = readAttendanceFilters(params, activity.business_date);
  const history = await readVisits(supabase, {
    gym: selected.gymId,
    member: activity.member_id,
    from: filters.from,
    to: filters.to,
    cursor: filters.cursor,
  });
  const timezone = gym.data.timezone;
  const timestamp = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: timezone });
  const expiry = activity.expiry_date;
  const expiresSoon = expiry && expiry >= activity.business_date && expiry <= addBusinessDays(activity.business_date, 7);
  const expired = expiry && expiry < activity.business_date;
  const links = { gym: selected.gymId, from: filters.from, to: filters.to };

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Card><CardContent className="p-4"><p className="text-sm">Visits this month</p>
          <p className="text-2xl font-bold tabular-nums">{activity.visits_this_month}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm">Attendance streak</p>
          <p className="text-2xl font-bold tabular-nums">{activity.streak_days} <span className="text-sm">days</span></p>
        </CardContent></Card>
      </div>
      {expiresSoon || expired ? (
        <p role="status" className="rounded-lg border border-border bg-surface p-3 text-sm">
          {expired ? "Membership expired on " : "Membership expires on "}{expiry}.
        </p>
      ) : null}
      <form method="get" action={path} className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface p-4">
        <div className="col-span-2 space-y-1">
          <Label htmlFor="attendance-gym">Gym</Label>
          <select id="attendance-gym" name="gym" defaultValue={selected.gymId}
            className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm">
            {memberships.map((membership) => <option key={membership.gymId} value={membership.gymId}>{membership.gymName}</option>)}
          </select>
        </div>
        <div className="space-y-1"><Label htmlFor="history-from">From</Label>
          <Input id="history-from" type="date" name="from" defaultValue={filters.from} max={activity.business_date} /></div>
        <div className="space-y-1"><Label htmlFor="history-to">Through</Label>
          <Input id="history-to" type="date" name="to" defaultValue={filters.to} max={activity.business_date} /></div>
        <Button type="submit" variant="outline" className="col-span-2">Filter history</Button>
      </form>
      {filters.invalidRange ? <p role="status" className="text-sm">Choose a range up to 93 days ending today or earlier.</p> : null}
      {!history.ok ? <p role="alert" className="text-sm">Attendance history is temporarily unavailable.</p>
        : history.visits.length === 0 ? <EmptyState title="No visits in this period" description="Choose a different date range." />
          : <Card>
            <CardHeader><CardTitle>Visits</CardTitle></CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                {history.visits.map((visit) => (
                  <li key={visit.id} className="space-y-1 py-3 text-sm">
                    <p className="font-semibold">{visit.branch_name}</p>
                    <p className="text-muted-foreground">In · {timestamp.format(new Date(visit.check_in_at))}</p>
                    {visit.check_out_at ? <p className="text-muted-foreground">Out · {timestamp.format(new Date(visit.check_out_at))}</p> : null}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>}
      <nav aria-label="Attendance history pages" className="flex flex-wrap gap-2">
        {filters.cursor ? <Link className={buttonVariants({ variant: "outline" })}
          href={attendanceHistoryLink(path, links)}>First page</Link> : null}
        {history.next ? <Link className={buttonVariants({ variant: "outline" })}
          href={attendanceHistoryLink(path, { ...links, beforeAt: history.next.at, beforeId: history.next.id })}>Older visits</Link> : null}
      </nav>
    </>
  );
}

export default function MemberAttendanceHistoryPage({ searchParams }: { searchParams: Promise<AttendanceSearch> }) {
  return (
    <main className="mx-auto min-h-screen max-w-md space-y-5 bg-background p-5 text-foreground">
      <GymFoxLogo variant="light" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Attendance history</h1>
        <Link href="/check-in" className={buttonVariants({ variant: "outline", size: "sm" })}>Check in</Link>
      </div>
      <Suspense fallback={<LoadingSkeleton className="h-44 rounded-xl" />}>
        <MemberHistory searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
