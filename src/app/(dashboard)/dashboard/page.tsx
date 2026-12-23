import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarClock, ChartNoAxesCombined, CircleCheck, QrCode, Users, Wallet } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { AttendanceLive } from "@/modules/attendance/components/attendance-live";
import { DashboardFilters } from "@/modules/dashboard/components/dashboard-filters";
import { PlanOverviewChart } from "@/modules/dashboard/components/plan-overview-chart";
import { DashboardServices, WelcomePoster } from "@/modules/dashboard/components/mobile-super-dashboard";
import { getOwnerDashboardData, type DashboardDateRange, type OwnerDashboardData } from "@/modules/dashboard/queries";

const periodLabels = { month: "This month", "7d": "Last 7 days", "30d": "Last 30 days" };
const number = new Intl.NumberFormat("en-IN");

function formatDay(date: string) {
  return new Intl.DateTimeFormat("en-IN", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

function display(value: number | null) {
  return value === null ? "—" : number.format(value);
}

function RevenueChart({ points, currency, mini = false }: {
  points: NonNullable<OwnerDashboardData["revenue"]>["points"];
  currency: string;
  mini?: boolean;
}) {
  const max = Math.max(1, ...points.map((value) => value.amount));
  const width = 480;
  const height = 136;
  const coords = points.length === 1 ? [0, width].map((x) => [x, height - (points[0].amount / max) * 112])
    : points.map((point, i) => [i * width / (points.length - 1), height - (point.amount / max) * 112]);
  const line = coords.map((xy) => xy.join(",")).join(" ");
  const id = mini ? "dashboard-mini-area" : "dashboard-revenue-area";
  return <div className={mini ? "gf-mini-chart" : "gf-chart"}>
    <svg viewBox={`-5 0 ${width + 10} ${height + 5}`} preserveAspectRatio="none" role={mini ? undefined : "img"}
      aria-hidden={mini || undefined} aria-label={mini ? undefined : points.map((point) => `${point.label} ${formatCurrency(point.amount, currency)}`).join(", ")}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="currentColor" stopOpacity=".27" />
        <stop offset="1" stopColor="currentColor" stopOpacity="0" />
      </linearGradient></defs>
      {!mini && [24, 61, 99, 136].map((y) => <line key={y} x1="0" x2={width} y1={y} y2={y} className="gf-chart-grid" />)}
      <polygon points={`0,${height} ${line} ${width},${height}`} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {!mini && coords.map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.7" fill="var(--surface)" stroke="currentColor" strokeWidth="2" />)}
    </svg>
    {!mini ? <div className="flex justify-between gap-2 text-[10px] text-muted-foreground">
      <span>{points.at(0)?.label}</span><span>{points.at(-1)?.label}</span>
    </div> : null}
  </div>;
}

function PanelMessage({ children }: { children: React.ReactNode }) {
  return <p className="gf-empty">{children}</p>;
}

function PanelTitle({ title, href, action = "View all" }: { title: string; href?: string; action?: string }) {
  return <div className="gf-panel-heading">
    <h2>{title}</h2>{href ? <Link className="gf-text-action" href={href}>{action}<ArrowRight size={13} /></Link> : null}
  </div>;
}

function Avatar({ name, photo }: { name: string; photo?: string }) {
  return <span className="gf-avatar">
    {photo ? <Image src={photo} alt="" width={36} height={36} unoptimized className="size-full object-cover" />
      : name.split(/\s+/).slice(0, 2).map((word) => word.slice(0, 1).toUpperCase()).join("")}
  </span>;
}

async function OwnerDashboardContent({ searchParams }: {
  searchParams: Promise<{ range?: string; branch?: string }>;
}) {
  const params = await searchParams;
  const range: DashboardDateRange = params.range === "7d" || params.range === "30d" ? params.range : "month";
  const data = await getOwnerDashboardData(range, typeof params.branch === "string" ? params.branch : "all");
  const currency = (value: number | null) => value === null ? "—" : formatCurrency(value, data.currency);
  const branchName = data.branches.find((item) => item.id === data.branch)?.name
    ?? (data.branches.length === 1 ? data.branches[0].name : data.branches.length > 1 ? "All branches" : null);
  const filters = { branches: data.branches, activeRange: range, activeBranch: data.branch ?? "all" };
  const owner = data.userName.trim().split(/\s+/)[0];
  const welcome = { gymName: data.gymName, userName: data.userName, ownerName: data.ownerName,
    greeting: data.greeting, poster: data.poster, editable: data.editable };
  const billing = data.role !== "trainer";
  const kpis = [
    { title: "Total revenue", value: currency(data.revenue?.amount ?? null), meta: periodLabels[range], href: "/payments", icon: ChartNoAxesCombined, tone: "mint", hidden: !billing },
    { title: "Active members", value: display(data.activeMembers), meta: "Active and expiring", href: "/members", icon: Users, tone: "mint" },
    { title: "Today's check-ins", value: display(data.attendanceCount), meta: branchName ?? "Gym attendance", href: "/attendance", icon: QrCode, tone: "sky" },
    { title: "Pending fees", value: currency(data.overdue?.amount ?? null), meta: data.overdue ? `${number.format(data.overdue.count)} open invoices` : "Open invoices", href: "/payments", icon: Wallet, tone: "peach", hidden: !billing },
  ];
  const attendanceHref = data.branch ? `/attendance?branch=${encodeURIComponent(data.branch)}` : "/attendance";

  return <div className="gf-dashboard">
    <div className="lg:hidden">
      <WelcomePoster data={welcome} branch={branchName} />
      <DashboardServices role={data.role} />
    </div>

    <header className="gf-dashboard-heading">
      <div className="hidden min-w-0 lg:block">
        <h1>{data.greeting}{owner ? `, ${owner}` : ""}</h1>
        <p>{data.gymName}{branchName ? ` · ${branchName}` : ""}</p>
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-2 lg:flex-initial">
        <h2 className="font-bold tracking-tight lg:hidden">Business overview</h2>
        <div className="hidden lg:block"><WelcomePoster data={welcome} branch={branchName} controlOnly /></div>
        {data.branches.length > 1 ? <DashboardFilters {...filters} kind="branch" /> : null}
      </div>
    </header>

    <div className="gf-kpis">
      {kpis.filter((item) => !item.hidden).map(({ title, value, meta, href, icon: Icon, tone }) =>
        <Link href={href} key={title} className="gf-card gf-kpi">
          <span className={`gf-kpi-icon gf-${tone}`}><Icon size={19} aria-hidden="true" /></span>
          <div className="min-w-0"><p>{title}</p><strong>{value}</strong><small>{meta}</small></div>
        </Link>)}
    </div>

    {billing ? <div className="lg:hidden">
      <article className="gf-revenue-card">
        <div className="flex items-start justify-between gap-3">
          <p>Total revenue</p><DashboardFilters {...filters} kind="range" />
        </div>
        <div className="relative mt-1 min-h-12">
          <strong className="relative z-10 text-[clamp(1.5rem,6vw,2.05rem)] tracking-[-.055em] tabular-nums">{currency(data.revenue?.amount ?? null)}</strong>
          {data.revenue?.growth != null ? <div className="relative z-10 mt-1 text-xs font-semibold text-emerald-300">
            {data.revenue.growth >= 0 ? "+" : ""}{data.revenue.growth.toFixed(1)}% vs previous period
          </div> : <p className="relative z-10 mt-1 text-xs">No comparison available</p>}
          {data.revenue && data.revenue.amount > 0 ? <RevenueChart points={data.revenue.points} currency={data.currency} mini /> : null}
        </div>
      </article>
    </div> : null}

    <div className="gf-mobile-kpis lg:hidden">
      {[
        { label: "Active members", value: display(data.activeMembers), Icon: Users, tone: "mint", href: "/members", visible: true },
        { label: "Pending fees", value: currency(data.overdue?.amount ?? null), Icon: Wallet, tone: "cream", href: "/payments", visible: billing },
        { label: "Expiring soon", value: display(data.expiringCount), Icon: CalendarClock, tone: "rose", href: "/members?view=renewals", visible: true },
      ].filter((x) => x.visible).map(({ label, value, Icon, tone, href }) => <Link key={label} href={href} className="gf-card gf-mobile-kpi">
        <span className={`gf-kpi-icon gf-${tone}`}><Icon size={15} aria-hidden="true" /></span>
        <div className="min-w-0"><p>{label}</p><strong>{value}</strong></div>
      </Link>)}
    </div>

    <section className="gf-analytics">
      {billing ? <article className="gf-card gf-panel">
        <div className="gf-panel-heading"><h2>Revenue overview</h2><DashboardFilters {...filters} kind="range" /></div>
        {data.revenue?.growth != null ? <p className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
          {data.revenue.growth >= 0 ? <ArrowUpRight size={15} className="text-green-600" /> : <ArrowDownRight size={15} className="text-red-600" />}
          <strong>{data.revenue.growth.toFixed(1)}%</strong> vs previous period
        </p> : null}
        {data.revenue?.amount ? <RevenueChart points={data.revenue.points} currency={data.currency} />
          : <PanelMessage>{data.revenue ? "No verified payments in this period." : "Revenue data unavailable."}</PanelMessage>}
      </article> : null}
      <article className="gf-card gf-panel">
        <PanelTitle title="Memberships" />
        <PlanOverviewChart plans={data.plans} />
      </article>
    </section>

    <div className="gf-secondary-grid">
      <section className="gf-card gf-panel">
        <PanelTitle title="Recent check-ins" href={attendanceHref} />
        <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-xs font-semibold text-muted-foreground">{display(data.attendanceCount)} today</span>
          {data.attendanceTopic ? <AttendanceLive topic={data.attendanceTopic} compact /> : null}
        </div>
        {data.attendance?.length ? <ul className="gf-rows">{data.attendance.map((visit) => <li key={visit.id}>
          <Avatar name={visit.memberName} photo={visit.photoUrl} />
          <div className="min-w-0 flex-1"><strong>{visit.memberName}</strong><small>{visit.branchName}</small></div>
          <span className="text-right text-xs text-muted-foreground">{visit.checkInAt}</span>
          <CircleCheck className="hidden shrink-0 text-green-600 sm:block" size={15} aria-hidden="true" />
        </li>)}</ul> : <PanelMessage>{data.attendance ? "No check-ins to show yet." : "Attendance history unavailable."}</PanelMessage>}
      </section>

      <section className="gf-card gf-panel">
        <PanelTitle title="Membership renewals" href="/members?view=renewals" />
        {data.renewals?.length ? <ul className="gf-rows">{data.renewals.map((item) => <li key={item.id}>
          <Avatar name={item.name} />
          <div className="min-w-0 flex-1"><strong>{item.name}</strong><small>Expires {formatDay(item.date)}</small></div>
          <Link href="/members?view=renewals" className="gf-text-action">View <span className="sr-only">renewals</span><ArrowRight size={13} /></Link>
        </li>)}</ul> : <PanelMessage>{data.renewals ? "No memberships expiring in the next 7 days." : "Renewals unavailable."}</PanelMessage>}
      </section>
    </div>

    {billing ? <div className="gf-secondary-grid">
      <section className="gf-card gf-panel">
        <PanelTitle title="Recent payments" href="/payments" action="Ledger" />
        {data.payments?.length ? <ul className="gf-rows">{data.payments.map((payment) => <li key={payment.id}>
          <span className="gf-kpi-icon gf-mint"><Wallet size={17} /></span>
          <div className="min-w-0 flex-1"><strong>{currency(Number(payment.amount))}</strong><small>{payment.method.replaceAll("_", " ")}</small></div>
          <span className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: data.timezone }).format(new Date(payment.paid_at))}</span>
        </li>)}</ul> : <PanelMessage>{data.payments ? "No payments in this period." : "Payments unavailable."}</PanelMessage>}
      </section>
      <section className="gf-card gf-panel">
        <PanelTitle title="Pending fees" href="/payments" />
        {data.overdue?.items.length ? <ul className="gf-rows">{data.overdue.items.map((invoice) => <li key={invoice.id}>
          <span className="gf-kpi-icon gf-cream"><Wallet size={17} /></span>
          <div className="min-w-0 flex-1"><strong>{invoice.invoice_number}</strong><small>Due {formatDay(invoice.due_date)}</small></div>
          <strong>{currency(Math.max(0, Number(invoice.total_amount) - Number(invoice.amount_paid)))}</strong>
        </li>)}</ul> : <PanelMessage>{data.overdue ? "No open invoices." : "Pending fees unavailable."}</PanelMessage>}
      </section>
    </div> : null}

    <section className="gf-promo">
      <Image src="/images/premium-gym.webp" alt="" fill sizes="(min-width: 1024px) 80vw, 100vw" className="object-cover object-right" />
      <div className="gf-poster-scrim" />
      <div className="relative max-w-sm">
        <h2>Build a Stronger<br />Gym Business</h2>
        <p>Manage members, payments, attendance and grow your fitness brand with GYMFOX.</p>
        <Link className="gf-photo-action" href="/members">Manage members <ArrowRight size={16} /></Link>
      </div>
    </section>
  </div>;
}

export default function OwnerDashboardPage({ searchParams }: { searchParams: Promise<{ range?: string; branch?: string }> }) {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><OwnerDashboardContent searchParams={searchParams} /></Suspense>;
}
