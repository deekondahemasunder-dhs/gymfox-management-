import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createBranchSchema } from "../src/modules/branches/schemas.ts";
import {
  calculateProfitAndLoss,
  createExpenseSchema,
  exportExpensesCsv,
} from "../src/modules/reports/schemas.ts";

describe("Financial Reports & P&L", () => {
  it("calculates P&L summary and net margin accurately", () => {
    const pnl = calculateProfitAndLoss(200000, 50000);
    assert.equal(pnl.totalRevenue, 200000);
    assert.equal(pnl.totalExpenses, 50000);
    assert.equal(pnl.netProfit, 150000);
    assert.equal(pnl.marginPercent, 75);
  });

  it("validates expense schema and sanitizes CSV export", () => {
    const valid = createExpenseSchema.safeParse({
      category: "Rent",
      title: "Monthly Lease",
      amount: 65000,
      expenseDate: "2026-12-01",
      branchName: "Indiranagar Main",
    });
    assert.equal(valid.success, true);

    const csv = exportExpensesCsv([
      {
        id: "e1",
        category: "Other",
        title: "=SUM(A1:A5)",
        amount: 500,
        expenseDate: "2026-12-21",
        branchName: "Main",
      },
    ]);
    assert.match(csv, /"'=SUM\(A1:A5\)"/);
  });
});

describe("Multi-Branch Validation", () => {
  it("validates branch creation schema", () => {
    const res = createBranchSchema.safeParse({
      name: "HSR Layout Studio",
      code: "BLR-HSR",
      city: "Bengaluru",
      address: "27th Main Road",
      phone: "+91 98450 33221",
    });
    assert.equal(res.success, true);
  });
});
