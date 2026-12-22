import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assistantPromptSchema,
  generateTenantInsight,
} from "../src/modules/ai-assistant/schemas.ts";
import { trialEnquirySchema } from "../src/modules/marketplace/schemas.ts";
import {
  saasTierSchema,
  tenantStatusSchema,
} from "../src/modules/super-admin/schemas.ts";

describe("MERU Super Admin & Marketplace Schemas", () => {
  it("validates tenant status and SaaS tier enums", () => {
    assert.equal(tenantStatusSchema.safeParse("active").success, true);
    assert.equal(tenantStatusSchema.safeParse("suspended").success, true);
    assert.equal(saasTierSchema.safeParse("enterprise").success, true);
    assert.equal(saasTierSchema.safeParse("unknown").success, false);
  });

  it("validates marketplace trial enquiry and blocks honeypot spam", () => {
    const valid = trialEnquirySchema.safeParse({
      gymId: "gym-1",
      gymName: "IronPeak Fitness Club",
      fullName: "Ananya Rao",
      phone: "+91 98450 11223",
      website: "",
    });
    assert.equal(valid.success, true);

    const spam = trialEnquirySchema.safeParse({
      gymId: "gym-1",
      gymName: "IronPeak Fitness Club",
      fullName: "Bot User",
      phone: "+91 98450 11223",
      website: "https://spam.example.com",
    });
    assert.equal(spam.success, false);
  });
});

describe("AI Business Assistant", () => {
  it("validates prompt length and generates aggregated insights without PII", () => {
    assert.equal(assistantPromptSchema.safeParse({ prompt: "hi" }).success, false);

    const insight = generateTenantInsight("Who is at churn risk?", {
      gymName: "IronPeak Fitness",
      activeMembers: 487,
      expiringSoonCount: 19,
      monthlyRevenue: 276500,
      previousMonthRevenue: 253900,
      monthlyExpenses: 166000,
      attendanceRatePct: 96,
    });

    assert.match(insight.headline, /Churn Risk/i);
    assert.match(insight.summary, /19/);
  });
});
