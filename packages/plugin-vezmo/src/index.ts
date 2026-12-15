import { createHmac, timingSafeEqual } from "node:crypto";
import {
  definePaymentProvider,
  parsePaymentAmountCents,
  WebhookSignatureError,
  type PaymentMode,
  type PaymentProviderContext,
} from "@paymug/plugin-sdk";
import type { VezmoSecurePayment, VezmoToken, VezmoWebhook } from "./types";

const API_BASE = "https://api.vezmo.com/api/v1";

function envNames(mode: PaymentMode) {
  const prefix = `VEZMO_${mode.toUpperCase()}`;
  return {
    apiKey: `${prefix}_API_KEY`,
    apiSecret: `${prefix}_API_SECRET`,
    webhookSecret: `${prefix}_WEBHOOK_SECRET`,
  };
}

function envFor(mode: PaymentMode) {
  const names = envNames(mode);
  return {
    required: [names.apiKey, names.apiSecret],
    webhook: [names.webhookSecret],
  };
}

/** Calls the Vezmo API and returns the `data` part of the answer. */
async function callVezmo<T>(
  context: PaymentProviderContext,
  path: string,
  headers: Record<string, string>,
  body?: object,
): Promise<T> {
  const response = await context.fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      ...headers,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  const answer = (await response.json().catch(() => undefined)) as
    | { success?: boolean; message?: string; data?: T }
    | undefined;
  if (!response.ok || !answer?.success || !answer.data) {
    throw new Error(
      `Vezmo: ${answer?.message || `request failed (${response.status})`}`,
    );
  }
  return answer.data;
}

/** Vezmo allows only 5 logins a minute, so each token is reused until it ends. */
const tokens = new Map<string, { token: string; expiresAt: number }>();

async function accessToken(context: PaymentProviderContext) {
  const names = envNames(context.mode);
  const apiKey = context.env[names.apiKey];
  const apiSecret = context.env[names.apiSecret];
  const cacheKey = `${apiKey}:${apiSecret}`;
  const cached = tokens.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.token;
  const { accessToken } = await callVezmo<VezmoToken>(
    context,
    "/merchant/api-auth/login",
    { "x-api-key": apiKey, "x-api-secret": apiSecret },
  );
  // A minute early, so a token never runs out on the way.
  const lifetime = (accessToken.expiresIn ?? 900) - 60;
  tokens.set(cacheKey, {
    token: accessToken.token,
    expiresAt: Date.now() + lifetime * 1000,
  });
  return accessToken.token;
}

/** Vezmo refuses return addresses without https, such as a local site. */
function returnUrl(url: string) {
  if (!url.startsWith("https://")) return undefined;
  // Vezmo appends `?paymentId=…`; the last parameter takes the damage if it
  // does so to an address that already has a query.
  const target = new URL(url);
  target.searchParams.set("via", "vezmo");
  return target.toString();
}

/** X-Webhook-Signature-V2: hex HMAC of `timestamp.body`, at most 5 minutes old. */
function isSignedByVezmo(body: string, headers: Headers, secret: string) {
  const timestamp = headers.get("x-webhook-timestamp") || "";
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300)) return false;
  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${body}`, "utf8")
    .digest();
  const received = Buffer.from(
    headers.get("x-webhook-signature-v2") || "",
    "hex",
  );
  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}

export default definePaymentProvider({
  id: "vezmo",
  cardForm: true,
  name: "Vezmo",
  checkoutName: "Card",
  env: { sandbox: envFor("sandbox"), live: envFor("live") },
  allowedHosts: ["api.vezmo.com"],
  currencies: [
    "USD", "EUR", "GBP", "CAD", "AUD", "AED", "SGD", "INR", "BDT", "BRL",
  ],
  setupSteps: [
    "In Vezmo, open VezmoPay > Developers > Trusted origins and add this store's web address, or the card form stays empty.",
    "In Vezmo, open VezmoPay > Developers > API keys and create a key with secure-payment.create. Use a test key for sandbox.",
    "Under Webhooks, add the webhook URL with the matching environment (Test or Live) and keep the default Vezmo signing format.",
    "Select the events payment.success, payment.failed and payment.canceled.",
    "Copy the signing secret (whsec_…) into the environment variable above.",
  ],

  async createCheckout(context, input) {
    const { payment, securePayment } = await callVezmo<VezmoSecurePayment>(
      context,
      "/merchant/secure-payments",
      {
        Authorization: `Bearer ${await accessToken(context)}`,
        "Idempotency-Key": input.orderId,
      },
      {
        title: input.productName.slice(0, 120),
        amount: input.amount / 100,
        currency: input.currency,
        // No `client`: Vezmo then also wants a country and postal code.
        successUrl: returnUrl(input.successUrl),
        cancelUrl: returnUrl(input.cancelUrl),
        descriptor: `Order ${input.orderId}`.slice(0, 64),
      },
    );
    return {
      url: securePayment.url,
      paymentId: payment.id,
      embed: { kind: "vezmo", token: securePayment.clientToken },
    };
  },

  async parseWebhook(context, request) {
    const body = await request.text();
    const secret = context.env[envNames(context.mode).webhookSecret];
    if (!isSignedByVezmo(body, request.headers, secret)) {
      throw new WebhookSignatureError("Invalid Vezmo signature");
    }
    const { event, data } = JSON.parse(body) as VezmoWebhook;
    if (
      event !== "payment.success" &&
      event !== "payment.failed" &&
      event !== "payment.canceled"
    ) {
      return null;
    }
    // A test event must never deliver a real order, and the other way round.
    if (!data || data.livemode !== (context.mode === "live")) return null;
    const providerPaymentId = data.paymentId || data.id;
    if (!providerPaymentId) throw new Error("Vezmo event has no payment id");
    if (event !== "payment.success") {
      return {
        type: "failed",
        providerPaymentId,
        message:
          data.decline?.message || data.reason || "Vezmo payment did not complete",
        details: data,
      };
    }
    return {
      type: "paid",
      providerPaymentId,
      amount: parsePaymentAmountCents(data.amount) ?? 0,
      currency: data.currency || "",
    };
  },
});
