import { defineBuiltInPaymentProvider } from "@paymug/plugin-sdk";

export const PAYPAL_ENV_KEYS = {
  sandbox: {
    clientId: "PAYPAL_SANDBOX_CLIENT_ID",
    clientSecret: "PAYPAL_SANDBOX_CLIENT_SECRET",
  },
  live: {
    clientId: "PAYPAL_LIVE_CLIENT_ID",
    clientSecret: "PAYPAL_LIVE_CLIENT_SECRET",
  },
} as const;

const env = (mode: "sandbox" | "live") => ({
  required: Object.values(PAYPAL_ENV_KEYS[mode]),
  webhook: [],
});

export default defineBuiltInPaymentProvider({
  id: "paypal",
  name: "PayPal",
  typicalFee: { percent: 349, fixed: 49, currency: "USD" },
  env: { sandbox: env("sandbox"), live: env("live") },
  allowedHosts: ["api-m.paypal.com", "api-m.sandbox.paypal.com"],
});
