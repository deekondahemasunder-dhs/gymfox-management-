import type { OwnerDashboardData } from "../queries";

export function PlanOverviewChart({ plans }: { plans: OwnerDashboardData["plans"] }) {
  if (!plans?.length) return <p className="gf-empty">{plans === null ? "Membership distribution unavailable." : "No active plans in this branch."}</p>;
  const total = plans.reduce((sum, plan) => sum + plan.count, 0);
  const chart = plans.slice(0, 4);
  const rest = total - chart.reduce((sum, plan) => sum + plan.count, 0);
  if (rest) chart.push({ name: "Other plans", count: rest });
  const colors = ["#7e22ce", "#ff6a00", "#2563eb", "#16a34a", "#eab308"];
  const slices = chart.map((item, index) => {
    const start = chart.slice(0, index).reduce((sum, plan) => sum + plan.count, 0);
    return `${colors[index]} ${start / total * 100}% ${(start + item.count) / total * 100}%`;
  });
  return <div className="gf-distribution">
    <div className="gf-donut" style={{ backgroundImage: `conic-gradient(${slices.join(", ")})` }} aria-hidden="true">
      <span><small>Active</small><strong>{new Intl.NumberFormat("en-IN").format(total)}</strong></span>
    </div>
    <ul className="min-w-0 flex-1 space-y-2 text-xs">
      {chart.map((item, index) => <li className="flex items-center gap-2" key={index}>
        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: colors[index] }} />
        <span className="min-w-0 flex-1 break-words">{item.name}</span>
        <strong className="tabular-nums" aria-label={`${item.count} active subscriptions`}>{Math.round(item.count / total * 100)}%</strong>
      </li>)}
    </ul>
  </div>;
}
