import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getStripeConfig } from "@/modules/billing/stripe";
import { parseStripeCheckoutEvent } from "@/modules/billing/stripe-events";

export async function POST(request: Request) {
  const config = getStripeConfig();
  if (!config || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({ error: "Payments webhook unavailable" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature" }, { status: 400 });
  }

  let event;
  try {
    const body = Buffer.from(await request.arrayBuffer());
    event = config.stripe.webhooks.constructEvent(body, signature, config.webhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid Stripe signature or event" }, { status: 400 });
  }

  if (event.livemode !== config.livemode) {
    return NextResponse.json({ error: "Unexpected Stripe mode" }, { status: 400 });
  }

  let paymentEvent;
  try {
    paymentEvent = parseStripeCheckoutEvent(event);
  } catch {
    console.error("Invalid verified Stripe Checkout event", { eventId: event.id });
    return NextResponse.json({ error: "Invalid Checkout event" }, { status: 400 });
  }
  if (!paymentEvent) return NextResponse.json({ ok: true });

  const { data: outcome, error } = await createSupabaseAdminClient()
    .rpc("apply_stripe_checkout_event", paymentEvent);
  if (error) {
    console.error("Stripe settlement could not be persisted", { eventId: event.id, code: error.code });
    return NextResponse.json({ error: "Unable to process payment event" }, { status: 503 });
  }
  if (outcome === "review") {
    console.error("Stripe payment requires reconciliation", { eventId: event.id });
  }

  revalidatePath("/payments");
  revalidatePath("/dashboard");
  return NextResponse.json({ ok: true });
}
