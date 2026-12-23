"use client";

import { useRouter, useSearchParams } from "next/navigation";
import type { DashboardBranchOption, DashboardDateRange } from "../queries";

export function DashboardFilters({ branches, activeRange, activeBranch, kind }: {
  branches: DashboardBranchOption[];
  activeRange: DashboardDateRange;
  activeBranch: string;
  kind: "range" | "branch";
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const change = (value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set(kind, value);
    router.push(`/dashboard?${params.toString()}`, { scroll: false });
  };
  return kind === "range" ? <select className="gf-filter" aria-label="Reporting period" value={activeRange}
    onChange={(event) => change(event.target.value)}>
    <option value="month">This month</option><option value="30d">Last 30 days</option><option value="7d">Last 7 days</option>
  </select> : <select className="gf-filter" aria-label="Dashboard branch" value={activeBranch}
    onChange={(event) => change(event.target.value)}>
    <option value="all">All branches</option>
    {branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}
  </select>;
}
