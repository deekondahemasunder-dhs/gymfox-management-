import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import {
  generateMemberQrToken,
  isDuplicateCheckIn,
  verifyMemberQrToken,
} from "../src/modules/attendance/qr.ts";
import {
  calculateInvoiceTotal,
  resolveInvoiceStatus,
  verifyWebhookSignature,
} from "../src/modules/billing/utils.ts";

describe("Billing & Webhook Integrity", () => {
  it("calculates invoice totals with bounded discounts and tax", () => {
    assert.equal(calculateInvoiceTotal(4000, 500, 180), 3680);
    assert.equal(calculateInvoiceTotal(1000, 5000, 0), 0);
  });

  it("resolves invoice payment statuses accurately", () => {
    assert.equal(resolveInvoiceStatus(4000, 0), "unpaid");
    assert.equal(resolveInvoiceStatus(4000, 1500), "partial");
    assert.equal(resolveInvoiceStatus(4000, 4000), "paid");
    assert.equal(resolveInvoiceStatus(4000, 4000, true), "void");
  });

  it("verifies HMAC-SHA256 webhook signatures strictly", () => {
    const secret = "whsec_test_secret_123";
    const body = JSON.stringify({ providerPaymentId: "pay_123", amount: 1500 });
    const validSig = createHmac("sha256", secret).update(body, "utf8").digest("hex");

    assert.equal(verifyWebhookSignature(body, validSig, secret), true);
    assert.equal(verifyWebhookSignature(body, "deadbeef", secret), false);
    assert.equal(verifyWebhookSignature(`${body} `, validSig, secret), false);
    assert.equal(verifyWebhookSignature(body, undefined, secret), false);
  });
});

describe("QR Check-In Security", () => {
  it("signs and verifies time-windowed member QR tokens", () => {
    const secret = "qr_member_secret_xyz";
    const nowSec = 1_700_000_000;
    const token = generateMemberQrToken("GF-1041", secret, nowSec);

    const valid = verifyMemberQrToken(token, secret, nowSec + 30, 120);
    assert.equal(valid.valid, true);
    assert.equal(valid.memberCode, "GF-1041");

    const expired = verifyMemberQrToken(token, secret, nowSec + 300, 120);
    assert.equal(expired.valid, false);

    const tampered = verifyMemberQrToken(`${token}x`, secret, nowSec + 10, 120);
    assert.equal(tampered.valid, false);
  });

  it("enforces duplicate check-in cooldown window", () => {
    const nowMs = Date.parse("2026-12-21T10:15:00Z");
    assert.equal(isDuplicateCheckIn("2026-12-21T10:05:00Z", nowMs), true);
    assert.equal(isDuplicateCheckIn("2026-12-21T09:50:00Z", nowMs), false);
    assert.equal(isDuplicateCheckIn(null, nowMs), false);
  });
});
