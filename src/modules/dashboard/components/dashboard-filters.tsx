"use client";

import { useRouter, useSearchParams } from "next/navigation";
import type {
  DashboardBranchOption,
  DashboardDateRange,
} from "@/modules/dashboard/queries";

export function DashboardFilters({
  branches,
  activeRange,
  activeBranch,
}: {
  branches: DashboardBranchOption[];
  activeRange: DashboardDateRange;
  activeBranch: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const updateFilter = (key: "range" | "branch", value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    router.push(`/dashboard?${params.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Date range filter"
        value={activeRange}
        onChange={(e) => updateFilter("range", e.target.value)}
        className="h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="month">This Month</option>
        <option value="30d">Last 30 Days</option>
        <option value="7d">Last 7 Days</option>
      </select>

      {branches.length > 1 ? (
        <select
          aria-label="Branch filter"
          value={activeBranch}
          onChange={(e) => updateFilter("branch", e.target.value)}
          className="h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="all">All Branches</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}
