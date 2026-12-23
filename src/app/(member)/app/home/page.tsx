import { Suspense } from "react";
import Link from "next/link";
import { CalendarCheck, ChevronRight, CreditCard, Dumbbell, QrCode } from "lucide-react";
import { EmptyState, LoadingSkeleton } from "@/components/feedback/states";
import { formatCurrency } from "@/lib/utils";
import { attendanceSummarySchema } from "@/modules/attendance/history";
import { businessDate } from "@/modules/attendance/history-filters";
import { getMemberOverview } from "@/modules/members/member-workspace";

async function MemberHomeContent() {
  const data = await getMemberOverview();
  const visit = attendanceSummarySchema.safeParse(data?.summary.data);
  const progress = visit.success ? visit.data[0] : null;
  const today = data ? businessDate(data.timezone) : "";
  const records = data?.subscriptions.data ?? [];
  const current = records.find((entry) => entry.status === "active" && entry.start_date <= today && entry.end_date >= today) ?? records[0];
  const plan = Array.isArray(current?.membership_plans) ? current.membership_plans[0] : current?.membership_plans;
  const status = current?.status === "active" && current.end_date < today ? "expired" : current?.status;
  const name = data?.member?.full_name.split(/\s+/)[0];
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: data?.timezone ?? "UTC" });
  return <div className="space-y-4">
    <header><h1 className="text-2xl font-bold tracking-tight">{name ? `Welcome, ${name}` : "Member home"}</h1>
      {data ? <p className="text-sm text-muted-foreground">{data.gym.gymName}</p> : null}</header>
    {current ? <section className="gf-member-card" aria-label="Your membership">
      <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Your membership</h2>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${status === "active" ? "border-green-400/60 text-green-300" : "border-white/35 text-white"}`}>
          {status === "active" && current.start_date > today ? "Upcoming" : status}
        </span></div>
      <div className="mt-4">
        <p className="text-xl font-bold">{plan?.name ?? "Plan details unavailable"}</p>
        {plan && data ? <p className="mt-1 text-sm text-slate-200">{formatCurrency(Number(plan.price), data.gym.currency)} / {plan.duration_days} days</p> : null}
      </div>
      <div className="mt-4 flex justify-between gap-2 border-y border-white/15 py-2.5 text-sm">
        <span className="text-slate-300">Valid until</span><time dateTime={current.end_date}>{current.end_date}</time>
      </div>
      <Link href="/check-in/history" className="mt-2 flex min-h-11 items-center gap-3">
        <CalendarCheck className="shrink-0 text-green-300" size={19} />
        <div className="flex-1"><strong>{progress ? progress.visits_this_month : "—"}</strong><p className="text-xs text-slate-300">Visits this month</p></div>
        <ChevronRight size={17} />
      </Link>
    </section> : <EmptyState title={data?.subscriptions.error ? "Membership is unavailable" : "No membership to show"}
      description="Ask the gym front desk to check that your account is linked to your membership." />}
    <div className="grid grid-cols-2 gap-2">
      {[
        { label: "Scan branch QR", href: "/check-in", icon: QrCode, tone: "sky" },
        { label: "Workouts", href: "/app/workouts", icon: Dumbbell, tone: "peach" },
      ].map(({ label, href, icon: Icon, tone }) => <Link href={href} key={href} className="gf-card flex min-h-16 items-center gap-2 p-2 text-xs font-bold">
        <span className={`gf-kpi-icon gf-${tone}`}><Icon size={18} /></span>{label}
      </Link>)}
    </div>
    <section id="payments" className="gf-card gf-panel scroll-mt-20">
      <div className="gf-panel-heading"><h2>Payment history</h2></div>
      {data?.payments.data?.length ? <ul className="gf-rows">{data.payments.data.map((payment) => <li key={payment.id}>
        <span className="gf-kpi-icon gf-mint"><CreditCard size={16} /></span>
        <div className="flex-1"><strong>{formatCurrency(Number(payment.amount), data.gym.currency)}</strong>
          <small>{payment.method.replaceAll("_", " ")}</small></div>
        <time dateTime={payment.paid_at} className="text-xs text-muted-foreground">{date.format(new Date(payment.paid_at))}</time>
      </li>)}</ul> : <p className="gf-empty">{data?.payments.error ? "Payment history is unavailable." : "No verified payments to show."}</p>}
    </section>
  </div>;
}

export default function MemberHomePage() {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><MemberHomeContent /></Suspense>;
}
