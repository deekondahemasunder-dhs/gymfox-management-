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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  monthlyRevenue: number;
  branches: string[];
  currency: string;
}) {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(initialExpenses);
  const [branchFilter, setBranchFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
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
      amount: 15000,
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
    () => calculateProfitAndLoss(monthlyRevenue, totalExpenses),
    [monthlyRevenue, totalExpenses],
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of filtered) {
      map.set(item.category, (map.get(item.category) ?? 0) + item.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  const onCreate = (values: CreateExpenseInput) => {
    startTransition(async () => {
      const res = await createExpenseAction(values);
      if (res.ok) {
        setExpenses((prev) => [
          {
            id: `exp-${Date.now()}`,
            category: values.category,
            title: values.title,
            amount: values.amount,
            expenseDate: values.expenseDate,
            branchName: values.branchName,
          },
          ...prev,
        ]);
        reset({
          category: "Rent",
          title: "",
          amount: 15000,
          expenseDate: new Date().toISOString().slice(0, 10),
          branchName: branches[0] ?? "Main Branch",
        });
        setShowForm(false);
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Expenses & Financial Reports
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
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium"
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
          <Button size="sm" onClick={() => setShowForm((s) => !s)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            {showForm ? "Close Form" : "Log Expense"}
          </Button>
        </div>
      </div>

      {/* P&L KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Gross Revenue
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
                {formatCurrency(pnl.totalRevenue, currency)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <ArrowUpRight className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Total Expenses
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-red-600">
                {formatCurrency(pnl.totalExpenses, currency)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <ArrowDownRight className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Net Profit
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                {formatCurrency(pnl.netProfit, currency)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-tint text-primary">
              <TrendingUp className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Net Margin
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {pnl.marginPercent}%
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Receipt className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </section>

      {showForm ? (
        <Card>
          <CardHeader>
            <CardTitle>Record Branch Expense</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onCreate)}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              noValidate
            >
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
              <div className="space-y-1.5">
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
              <div className="flex items-end justify-end gap-2">
                <Button type="submit" disabled={isPending}>
                  Save Expense
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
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
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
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
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader>
            <CardTitle>Expense Ledger</CardTitle>
          </CardHeader>
          {filtered.length === 0 ? (
            <CardContent>
              <EmptyState
                title="No expenses recorded"
                description="Log rent, utilities, salaries, or maintenance costs to track P&L."
                actionLabel="Log Expense"
                onAction={() => setShowForm(true)}
              />
            </CardContent>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-border bg-surface-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((exp) => (
                    <tr key={exp.id}>
                      <td className="px-4 py-3 font-medium">{exp.title}</td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">{exp.category}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {exp.branchName}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                        {formatDate(exp.expenseDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-red-600">
                        {formatCurrency(exp.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
