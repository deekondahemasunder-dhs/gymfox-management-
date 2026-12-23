import type Stripe from "stripe";
import { z } from "zod";

export const STRIPE_CHECKOUT_PURPOSE = "gymfox_invoice";

/** Normalize supported events after Stripe has verified the raw request. */
export function parseStripeCheckoutEvent(event: Stripe.Event) {
  if (event.account || event.context) return null;
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.expired") {
    return null;
  }

  const session = event.data.object;
  if (session.metadata?.purpose !== STRIPE_CHECKOUT_PURPOSE) return null;
  if (session.mode !== "payment" || session.livemode !== event.livemode) {
    throw new Error("Stripe payment mode does not match checkout.");
  }

  const input = {
    p_event_id: event.id,
    p_event_type: event.type,
    p_attempt_id: z.uuid().parse(session.client_reference_id),
    p_session_id: z.string().startsWith("cs_").parse(session.id),
    p_livemode: event.livemode,
  };
  if (event.type === "checkout.session.expired") {
    if (session.status !== "expired") throw new Error("Invalid expired checkout event.");
    return { ...input, p_payment_id: null, p_amount_minor: null, p_currency: null };
  }

  if (session.status !== "complete" || session.payment_status !== "paid") return null;
  const paymentId = typeof session.payment_intent === "string"
    ? session.payment_intent : session.payment_intent?.id;
  return {
    ...input,
    p_payment_id: z.string().startsWith("pi_").parse(paymentId),
    p_amount_minor: z.number().int().positive().parse(session.amount_total),
    p_currency: z.string().regex(/^[a-z]{3}$/).parse(session.currency),
  };
}
