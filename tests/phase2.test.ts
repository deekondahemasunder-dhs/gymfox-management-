import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkRateLimit } from "../src/lib/security/rate-limit.ts";
import { loginSchema, signupSchema } from "../src/modules/auth/schemas.ts";
import {
  onboardingSchema,
  slugifyGymName,
} from "../src/modules/onboarding/schemas.ts";

describe("Auth & Onboarding Validation", () => {
  it("validates login credentials", () => {
    const valid = loginSchema.safeParse({
      email: "owner@gymfox.io",
      password: "securePassword123",
    });
    assert.equal(valid.success, true);

    const invalid = loginSchema.safeParse({
      email: "not-an-email",
      password: "123",
    });
    assert.equal(invalid.success, false);
  });

  it("validates signup payload", () => {
    const valid = signupSchema.safeParse({
      fullName: "Sandeep Kumar",
      email: "sandeep@gymfox.io",
      phone: "+91 9876543210",
      password: "strongPassword1",
    });
    assert.equal(valid.success, true);
  });

  it("generates URL-safe gym slugs", () => {
    const slug = slugifyGymName("IronPeak Fitness & CrossFit!");
    assert.match(slug, /^ironpeak-fitness-crossfit-[a-z0-9]{4}$/);
  });

  it("validates complete onboarding payload", () => {
    const res = onboardingSchema.safeParse({
      gymName: "IronPeak Fitness",
      currency: "INR",
      timezone: "Asia/Kolkata",
      branchName: "Indiranagar",
      branchCity: "Bengaluru",
      branchAddress: "100 Feet Road",
      branchPhone: "+91 9876543210",
      plans: [{ name: "Monthly", durationDays: 30, price: 1500, enabled: true }],
    });
    assert.equal(res.success, true);
  });
});

describe("Rate Limiter", () => {
  it("blocks requests exceeding the window limit", () => {
    const key = `test-rl-${Date.now()}`;
    assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
    const blocked = checkRateLimit(key, 2, 10_000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
  });
});
