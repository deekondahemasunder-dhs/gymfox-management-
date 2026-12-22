import { z } from "zod";
import { buildSafeCsv } from "../../lib/security/sanitize.ts";

export const EXPENSE_CATEGORIES = [
  "Rent",
  "Utilities",
  "Salaries",
  "Maintenance",
  "Marketing",
  "Inventory Restock",
  "Other",
] as const;

export const createExpenseSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  title: z.string().trim().min(2, "Expense title is required").max(100),
  amount: z.number().positive("Amount must be greater than 0").max(10_000_000),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  branchName: z.string().trim().min(2).max(80),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export interface ExpenseRecord {
  id: string;
  category: (typeof EXPENSE_CATEGORIES)[number];
  title: string;
  amount: number;
  expenseDate: string;
  branchName: string;
}

export interface ProfitAndLossSummary {
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  marginPercent: number;
}

/** Calculate P&L summary and net profit margin percentage. */
export function calculateProfitAndLoss(
  totalRevenue: number,
  totalExpenses: number,
): ProfitAndLossSummary {
  const rev = Math.max(0, totalRevenue);
  const exp = Math.max(0, totalExpenses);
  const net = Math.round((rev - exp) * 100) / 100;
  const marginPercent =
    rev > 0 ? Math.round(((net / rev) * 100) * 10) / 10 : 0;
  return {
    totalRevenue: rev,
    totalExpenses: exp,
    netProfit: net,
    marginPercent,
  };
}

/** Export expenses as a formula-injection-safe CSV string. */
export function exportExpensesCsv(expenses: ExpenseRecord[]): string {
  return buildSafeCsv(
    ["Date", "Branch", "Category", "Title", "Amount"],
    expenses.map((e) => [
      e.expenseDate,
      e.branchName,
      e.category,
      e.title,
      e.amount,
    ]),
  );
}
