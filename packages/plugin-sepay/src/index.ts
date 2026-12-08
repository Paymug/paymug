import { createHmac, timingSafeEqual } from "node:crypto";
import {
  definePaymentProvider,
  WebhookSignatureError,
  type PaymentMode,
} from "@paymug/plugin-sdk";
import type { SepayIpnPayload } from "./types";

const SEPAY_CHECKOUT_URLS: Record<PaymentMode, string> = {
  sandbox: "https://pay-sandbox.sepay.vn/v1/checkout/init",
  live: "https://pay.sepay.vn/v1/checkout/init",
};

/** Fields covered by the checkout signature (custom_data is not signed). */
const SIGNED_FIELDS = new Set([
  "merchant",
  "operation",
  "payment_method",
  "order_amount",
  "currency",
  "order_invoice_number",
  "order_description",
  "customer_id",
  "success_url",
  "error_url",
  "cancel_url",
  "order_id",
]);

const SEPAY_CURRENCY = "VND";

/** Order amounts are stored in hundredths of the currency unit; VND has none. */
function toSepayAmount(amountCents: number): number {
  return Math.round(amountCents / 100);
}

/**
 * Mirrors the official `sepay-pg-node` SDK: signed fields are joined in the
 * object's own key order, so the checkout form must post inputs in that same
 * order.
 */
function signSepayCheckoutFields(
  fields: Record<string, string | number | undefined>,
  secretKey: string
): string {
  const signed = Object.keys(fields)
    .filter((name) => SIGNED_FIELDS.has(name) && fields[name] !== undefined)
    .map((name) => `${name}=${fields[name]}`);
  return createHmac("sha256", secretKey)
    .update(signed.join(","), "utf8")
    .digest("base64");
}

function matchesSecret(headerValue: string | null, secret: string): boolean {
  if (!headerValue) return false;
  const expected = Buffer.from(secret);
  const candidate = Buffer.from(headerValue);
  return (
    expected.length === candidate.length && timingSafeEqual(expected, candidate)
  );
}

function envNames(mode: PaymentMode) {
  const prefix = `SEPAY_${mode.toUpperCase()}`;
  return {
    merchantId: `${prefix}_MERCHANT_ID`,
    secretKey: `${prefix}_SECRET_KEY`,
    ipnSecret: `${prefix}_IPN_SECRET`,
  };
}

function envFor(mode: PaymentMode) {
  const names = envNames(mode);
  return {
    required: [names.merchantId, names.secretKey],
    webhook: [names.ipnSecret],
  };
}

export default definePaymentProvider({
  id: "sepay",
  name: "SePay",
  env: { sandbox: envFor("sandbox"), live: envFor("live") },
  allowedHosts: [],
  currencies: [SEPAY_CURRENCY],

  checkAmount(amount) {
    return amount % 100 === 0 ? undefined : "SePay amounts must be whole VND";
  },

  async createCheckout(context, input) {
    const names = envNames(context.mode);
    // The signature follows this key order, so the form must post it unchanged.
    const fields = {
      operation: "PURCHASE",
      order_invoice_number: input.orderId,
      order_amount: toSepayAmount(input.amount),
      currency: SEPAY_CURRENCY,
      order_description:
        `Order ${input.orderId.slice(0, 8)} - ${input.productName}`.slice(0, 120),
      success_url: input.successUrl,
      error_url: input.cancelUrl,
      cancel_url: input.cancelUrl,
      merchant: context.env[names.merchantId],
    };
    return {
      url: SEPAY_CHECKOUT_URLS[context.mode],
      fields: {
        ...fields,
        signature: signSepayCheckoutFields(fields, context.env[names.secretKey]),
      },
    };
  },

  async parseWebhook(context, request) {
    const secret = context.env[envNames(context.mode).ipnSecret];
    if (!matchesSecret(request.headers.get("x-secret-key"), secret)) {
      throw new WebhookSignatureError("Invalid SePay IPN secret");
    }
    const payload = JSON.parse(await request.text()) as SepayIpnPayload;
    if (!payload || typeof payload !== "object" || !payload.order) {
      throw new Error("Invalid SePay IPN payload");
    }
    const type = payload.notification_type;
    if (type !== "ORDER_PAID" && type !== "TRANSACTION_VOID") return null;
    const orderId = payload.order.order_invoice_number;
    if (!orderId) throw new Error("SePay IPN has no order reference");
    if (type === "TRANSACTION_VOID") {
      return {
        type: "failed",
        orderId,
        message: "SePay voided the transaction",
        details: payload,
      };
    }
    if (payload.order.order_status !== "CAPTURED") {
      throw new Error(`SePay order is ${payload.order.order_status ?? "unknown"}`);
    }
    return {
      type: "paid",
      orderId,
      amount: Math.round(Number(payload.order.order_amount) * 100),
      currency: payload.order.order_currency || "",
    };
  },
});
