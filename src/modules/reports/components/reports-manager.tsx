"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Plus,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DataTable,
  DataTableBody,
  DataTableHead,
  DataTableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDate } from "@/lib/utils";
import { createExpenseAction } from "@/modules/reports/actions";
import {
  calculateProfitAndLoss,
  createExpenseSchema,
  EXPENSE_CATEGORIES,
  exportExpensesCsv,
  type CreateExpenseInput,
  type ExpenseRecord,
} from "@/modules/reports/schemas";

export function ReportsManager({
  initialExpenses,
  monthlyRevenue,
  branches,
  currency,
}: {
  initialExpenses: ExpenseRecord[];
  monthlyRevenue: number | null;
  branches: string[];
  currency: string;
}) {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(initialExpenses);
  const [branchFilter, setBranchFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CreateExpenseInput>({
    resolver: zodResolver(createExpenseSchema),
    defaultValues: {
      category: "Rent",
      title: "",
      amount: 0,
      expenseDate: "",
      branchName: branches[0] ?? "Main Branch",
    },
  });

  useEffect(() => {
    setValue("expenseDate", new Date().toISOString().slice(0, 10));
  }, [setValue]);

  const filtered = useMemo(() => {
    if (branchFilter === "all") return expenses;
    return expenses.filter((e) => e.branchName === branchFilter);
  }, [expenses, branchFilter]);

  const totalExpenses = useMemo(
    () => filtered.reduce((sum, e) => sum + e.amount, 0),
    [filtered],
  );

  const pnl = useMemo(
    () => monthlyRevenue === null || branchFilter !== "all" ? null : calculateProfitAndLoss(monthlyRevenue, totalExpenses),
    [branchFilter, monthlyRevenue, totalExpenses],
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of filtered) {
      map.set(item.category, (map.get(item.category) ?? 0) + item.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  const onCreate = (values: CreateExpenseInput) => {
    setSaveError("");
    startTransition(async () => {
      const res = await createExpenseAction(values);
      if (res.ok && res.expense) {
        const expense = res.expense;
        setExpenses((prev) => [
          expense,
          ...prev,
        ]);
        reset({
          category: "Rent",
          title: "",
          amount: 0,
          expenseDate: new Date().toISOString().slice(0, 10),
          branchName: branches[0] ?? "Main Branch",
        });
        setShowForm(false);
      } else {
        setSaveError(res.message ?? "Could not record this expense.");
      }
    });
  };

  const handleExport = () => {
    const csv = exportExpensesCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gymfox-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="expenses" className="scroll-mt-20 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Expenses &amp; Financial Reports
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitor P&amp;L, branch expenses, and export tax-ready statements
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by branch"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="h-11 rounded-lg border border-border bg-surface px-3 text-xs font-semibold"
          >
            <option value="all">All Branches</option>
            {branches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={handleExport} className="gap-1.5">
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button size="sm" disabled={!branches.length} onClick={() => setShowForm(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Log Expense
          </Button>
        </div>
      </div>

      {/* P&L KPIs */}
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Card>
          <CardContent className="flex items-start justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Gross Revenue
              </p>
              <p className="mt-1.5 text-lg font-bold tabular-nums text-emerald-700 sm:text-2xl">
                {pnl ? formatCurrency(pnl.totalRevenue, currency) : "—"}
              </p>
            </div>
            <span className="hidden h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 sm:flex">
              <ArrowUpRight className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Total Expenses
              </p>
              <p className="mt-1.5 text-lg font-bold tabular-nums text-red-600 sm:text-2xl">
                {formatCurrency(totalExpenses, currency)}
              </p>
            </div>
            <span className="hidden h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600 sm:flex">
              <ArrowDownRight className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Net Profit
              </p>
              <p className="mt-1.5 text-lg font-bold tabular-nums text-foreground sm:text-2xl">
                {pnl ? formatCurrency(pnl.netProfit, currency) : "—"}
              </p>
            </div>
            <span className="hidden h-10 w-10 items-center justify-center rounded-lg bg-primary-tint text-primary sm:flex">
              <TrendingUp className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Net Margin
              </p>
              <p className="mt-1.5 text-lg font-bold tabular-nums sm:text-2xl">
                {pnl ? `${pnl.marginPercent}%` : "—"}
              </p>
            </div>
            <span className="hidden h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 sm:flex">
              <Receipt className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Category Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Spending by Category</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {categoryTotals.map(([cat, amt]) => {
              const pct =
                totalExpenses > 0 ? Math.round((amt / totalExpenses) * 100) : 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{cat}</span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(amt, currency)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Expense Ledger */}
        <div className="lg:col-span-2">
          {filtered.length === 0 ? (
            <EmptyState
              title="No expenses recorded"
              description="Log rent, utilities, salaries, or maintenance costs to track P&L."
              actionLabel="Log Expense"
              onAction={() => setShowForm(true)}
            />
          ) : (
            <>
              {/* Mobile Cards (< lg) */}
              <div className="space-y-2.5 lg:hidden">
                {filtered.map((exp) => (
                  <Card key={exp.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-foreground">
                        {exp.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {exp.category} • {exp.branchName} • {formatDate(exp.expenseDate)}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-red-600">
                      {formatCurrency(exp.amount, currency)}
                    </span>
                  </Card>
                ))}
              </div>

              {/* Desktop Data Table (>= lg) */}
              <Card className="hidden overflow-hidden lg:block">
                <CardHeader>
                  <CardTitle>Expense Ledger</CardTitle>
                </CardHeader>
                <DataTable>
                  <DataTableHead>
                    <tr>
                      <th className="px-4 py-3">Title</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </DataTableHead>
                  <DataTableBody>
                    {filtered.map((exp) => (
                      <DataTableRow key={exp.id}>
                        <td className="px-4 py-3 font-medium">{exp.title}</td>
                        <td className="px-4 py-3">
                          <Badge variant="neutral">{exp.category}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {exp.branchName}
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                          {formatDate(exp.expenseDate)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-red-600">
                          {formatCurrency(exp.amount, currency)}
                        </td>
                      </DataTableRow>
                    ))}
                  </DataTableBody>
                </DataTable>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Record Branch Expense Dialog */}
      <Dialog
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Record Branch Expense"
        description="Log rent, utilities, salaries, or maintenance costs"
      >
        <form onSubmit={handleSubmit(onCreate)} className="space-y-4" noValidate>
          {saveError ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">{saveError}</p> : null}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="exp-cat">Category</Label>
              <select
                id="exp-cat"
                className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm"
                {...register("category")}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-title">Description</Label>
              <Input
                id="exp-title"
                placeholder="Monthly Facility Rent"
                {...register("title")}
              />
              {errors.title ? (
                <p className="text-xs text-red-600">{errors.title.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-amt">Amount ({currency})</Label>
              <Input
                id="exp-amt"
                type="number"
                {...register("amount", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-date">Date</Label>
              <Input id="exp-date" type="date" {...register("expenseDate")} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="exp-branch">Branch</Label>
              <select
                id="exp-branch"
                className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm"
                {...register("branchName")}
              >
                {branches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save Expense"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
