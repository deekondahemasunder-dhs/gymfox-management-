import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSafeCsv, sanitizeCsvCell } from "../src/lib/security/sanitize.ts";
import { createMemberSchema } from "../src/modules/members/schemas.ts";
import {
  calculateSubscriptionEndDate,
  classifyMemberStatus,
} from "../src/modules/members/utils.ts";
import { membershipPlanSchema } from "../src/modules/plans/schemas.ts";

describe("Membership Plans & Member Calculations", () => {
  it("calculates subscription end dates accurately", () => {
    assert.equal(calculateSubscriptionEndDate("2026-01-01", 30), "2026-01-31");
    assert.equal(calculateSubscriptionEndDate("2026-01-01", 365), "2027-01-01");
  });

  it("classifies member statuses based on expiry and freeze state", () => {
    assert.equal(classifyMemberStatus("2026-12-25", true, "2026-12-21"), "frozen");
    assert.equal(classifyMemberStatus("2026-12-20", false, "2026-12-21"), "expired");
    assert.equal(classifyMemberStatus("2026-12-25", false, "2026-12-21"), "expiring");
    assert.equal(classifyMemberStatus("2027-02-01", false, "2026-12-21"), "active");
  });

  it("validates membership plan and member creation schemas", () => {
    const validPlan = membershipPlanSchema.safeParse({
      name: "Quarterly Pro",
      durationDays: 90,
      price: 4500,
      setupFee: 0,
      freezeDaysAllowed: 10,
    });
    assert.equal(validPlan.success, true);

    const validMember = createMemberSchema.safeParse({
      fullName: "Anil Reddy",
      phone: "+91 98450 77889",
      email: "anil@example.com",
      gender: "male",
      planId: "p-1",
      startDate: "2026-12-21",
    });
    assert.equal(validMember.success, true);
  });
});

describe("CSV Formula Injection Sanitization", () => {
  it("prefixes dangerous leading characters with a single quote", () => {
    assert.equal(sanitizeCsvCell("=CMD('calc')"), `"'=CMD('calc')"`);
    assert.equal(sanitizeCsvCell("+1234"), `"'+1234"`);
    assert.equal(sanitizeCsvCell("-500"), `"'-500"`);
    assert.equal(sanitizeCsvCell("@SUM(A1)"), `"'@SUM(A1)"`);
    assert.equal(sanitizeCsvCell("Priya N"), `"Priya N"`);
  });

  it("builds RFC-4180 CSV with sanitized cells", () => {
    const csv = buildSafeCsv(["Name", "Formula"], [["Priya", "=1+1"]]);
    assert.equal(csv, `"Name","Formula"\r\n"Priya","'=1+1"`);
  });
});
