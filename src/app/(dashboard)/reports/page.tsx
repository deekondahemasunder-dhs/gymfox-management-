import { ReportsManager } from "@/modules/reports/components/reports-manager";
import type { ExpenseRecord } from "@/modules/reports/schemas";

const PREVIEW_EXPENSES: ExpenseRecord[] = [
  {
    id: "exp-1",
    category: "Rent",
    title: "Indiranagar Studio Lease",
    amount: 65000,
    expenseDate: "2026-12-01",
    branchName: "Indiranagar Main",
  },
  {
    id: "exp-2",
    category: "Salaries",
    title: "Trainer & Front Desk Payroll",
    amount: 78000,
    expenseDate: "2026-12-05",
    branchName: "Indiranagar Main",
  },
  {
    id: "exp-3",
    category: "Utilities",
    title: "Electricity & AC Maintenance",
    amount: 14500,
    expenseDate: "2026-12-10",
    branchName: "Koramangala Studio",
  },
  {
    id: "exp-4",
    category: "Marketing",
    title: "Instagram Lead Ads",
    amount: 8500,
    expenseDate: "2026-12-14",
    branchName: "Koramangala Studio",
  },
];

export default function ReportsPage() {
  return (
    <ReportsManager
      initialExpenses={PREVIEW_EXPENSES}
      monthlyRevenue={276500}
      branches={["Indiranagar Main", "Koramangala Studio"]}
      currency="INR"
    />
  );
}
