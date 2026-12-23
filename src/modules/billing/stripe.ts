import "server-only";
import Stripe from "stripe";

export function getStripeConfig() {
  const key = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!key || !/^(sk|rk)_(test|live)_/.test(key) || !webhookSecret || !appUrl) {
    return null;
  }

  const url = URL.parse(appUrl);
  if (!url || url.username || url.password) return null;
  const localHttp = process.env.NODE_ENV !== "production"
    && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !localHttp) return null;

  return {
    stripe: new Stripe(key, { maxNetworkRetries: 2, timeout: 10_000 }),
    webhookSecret,
    origin: url.origin,
    livemode: /^(sk|rk)_live_/.test(key),
  };
}
