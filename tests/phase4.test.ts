import assert from "node:assert/strict";
import Stripe from "stripe";
import { parseStripeCheckoutEvent } from "../src/modules/billing/stripe-events.ts";
import { recordManualPaymentSchema } from "../src/modules/billing/schemas.ts";
import { describe, it } from "node:test";
import {
  generateMemberQrToken,
  isDuplicateCheckIn,
  verifyMemberQrToken,
} from "../src/modules/attendance/qr.ts";
import {
  calculateInvoiceTotal,
  resolveInvoiceStatus,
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

  const stripe = new Stripe("sk_test_local_unit_tests");
  const attemptId = "11111111-1111-4111-8111-111111111111";
  const session = {
    id: "cs_test_example",
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    livemode: false,
    client_reference_id: attemptId,
    metadata: { purpose: "gymfox_invoice" },
    payment_intent: "pi_test_example",
    amount_total: 150_000,
    currency: "inr",
  };

  function testEvent(type: string, checkout: typeof session) {
    const secret = "whsec_local_unit_tests";
    const payload = JSON.stringify({ id: "evt_test", type, livemode: false, data: { object: checkout } });
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
    const event = stripe.webhooks.constructEvent(Buffer.from(payload), header, secret);
    return { event, payload, header, secret };
  }

  it("validates the native Stripe signature on the raw body and maps a captured payment", () => {
    const { event, payload, header, secret } = testEvent("checkout.session.completed", session);
    assert.deepEqual(parseStripeCheckoutEvent(event), {
      p_event_id: "evt_test",
      p_event_type: "checkout.session.completed",
      p_attempt_id: attemptId,
      p_session_id: "cs_test_example",
      p_livemode: false,
      p_payment_id: "pi_test_example",
      p_amount_minor: 150_000,
      p_currency: "inr",
    });
    assert.throws(() => stripe.webhooks.constructEvent(payload + " ", header, secret));
  });

  it("separates unpaid completion and expiration from captured payments", () => {
    const unpaid = testEvent("checkout.session.completed", { ...session, payment_status: "unpaid" });
    const expired = testEvent("checkout.session.expired", {
      ...session, payment_status: "unpaid", status: "expired",
    });
    assert.equal(parseStripeCheckoutEvent(unpaid.event), null);
    assert.equal(parseStripeCheckoutEvent(expired.event)?.p_payment_id, null);
    assert.equal(parseStripeCheckoutEvent(expired.event)?.p_event_type, "checkout.session.expired");
  });

  it("requires a manual request ID and rejects fractional minor units", () => {
    const input = { invoiceId: attemptId, amount: 99.99, method: "cash" };
    assert.equal(recordManualPaymentSchema.safeParse(input).success, false);
    assert.equal(recordManualPaymentSchema.safeParse({ ...input, requestId: attemptId }).success, true);
    assert.equal(recordManualPaymentSchema.safeParse({
      ...input, amount: 99.999, requestId: attemptId,
    }).success, false);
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
