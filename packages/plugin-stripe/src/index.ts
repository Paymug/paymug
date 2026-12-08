import { defineBuiltInPaymentProvider } from "@paymug/plugin-sdk";

export const STRIPE_ENV_KEYS = {
  sandbox: {
    secretKey: "STRIPE_SANDBOX_SECRET_KEY",
    webhookSecret: "STRIPE_SANDBOX_WEBHOOK_SECRET",
  },
  live: {
    secretKey: "STRIPE_LIVE_SECRET_KEY",
    webhookSecret: "STRIPE_LIVE_WEBHOOK_SECRET",
  },
} as const;

const env = (mode: "sandbox" | "live") => ({
  required: [STRIPE_ENV_KEYS[mode].secretKey],
  webhook: [STRIPE_ENV_KEYS[mode].webhookSecret],
});

export default defineBuiltInPaymentProvider({
  id: "stripe",
  name: "Stripe",
  env: { sandbox: env("sandbox"), live: env("live") },
  allowedHosts: ["api.stripe.com"],
});
