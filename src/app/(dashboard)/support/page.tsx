import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import Link from "next/link";
import { ArrowRight, CalendarClock, QrCode, ShieldCheck } from "lucide-react";
import { isPreviewMode, getActiveMembership, getAuthContext } from "@/lib/auth/session";

async function SupportContent() {
  const role = isPreviewMode() ? "gym_owner" : getActiveMembership(await getAuthContext())?.role;
  const guides = [
    { title: "Branch QR attendance", detail: "Open Attendance to record a visit or manage branch posters where you have permission.", href: "/attendance", icon: QrCode },
    { title: "Upcoming renewals", detail: "Open Members to see memberships due within seven days.", href: "/members?view=renewals", icon: CalendarClock },
    ...(role === "gym_owner" || role === "branch_manager" ? [{ title: "Gym settings", detail: "Check workspace and account settings.", href: "/settings?tab=gym", icon: ShieldCheck }] : []),
  ];
  return <div className="mx-auto max-w-2xl space-y-4">
    <h1 className="text-2xl font-bold tracking-tight">Help &amp; support</h1>
    {guides.map(({ title, detail, href, icon: Icon }) => <Link key={href} href={href} className="gf-card flex min-h-16 items-center gap-3 p-4">
      <span className="gf-kpi-icon gf-peach"><Icon size={18} /></span>
      <div className="min-w-0 flex-1"><h2 className="text-sm font-bold">{title}</h2><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>
      <ArrowRight size={16} />
    </Link>)}
  </div>;
}

export default function SupportPage() {
  return <Suspense fallback={<LoadingSkeleton className="h-48 w-full" />}><SupportContent /></Suspense>;
}
