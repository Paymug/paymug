import { createHmac, timingSafeEqual } from "node:crypto";
import {
  definePaymentProvider,
  parsePaymentAmountCents,
  WebhookSignatureError,
  type PaymentMode,
  type PaymentProviderContext,
  type SubscriptionState,
} from "@paymug/plugin-sdk";
import type {
  WhopCheckout,
  WhopHook,
  WhopList,
  WhopMembership,
  WhopPayment,
  WhopProduct,
  WhopWebhook,
} from "./types";

/** The sandbox is a separate Whop with its own accounts, keys and webhooks. */
const API_BASE: Record<PaymentMode, string> = {
  sandbox: "https://sandbox-api.whop.com/api/v1",
  live: "https://api.whop.com/api/v1",
};
const API_VERSION = "2026-11-04-1";

/** Comes back on the payment, so the webhook can name the order. */
const ORDER_KEY = "paymug_order_id";
const RECORD_KEY = "paymug_record_id";

const WEBHOOK_EVENTS = [
  "payment.succeeded",
  "payment.failed",
  "membership.activated",
  "membership.updated",
];

/** Whop counts billing periods in days. */
const PERIOD_DAYS = { week: 7, month: 30, year: 365 };

function envNames(mode: PaymentMode) {
  const prefix = `WHOP_${mode.toUpperCase()}`;
  return {
    apiKey: `${prefix}_API_KEY`,
    webhookSecret: `${prefix}_WEBHOOK_SECRET`,
  };
}

function envFor(mode: PaymentMode) {
  const names = envNames(mode);
  return { required: [names.apiKey], webhook: [names.webhookSecret] };
}

/**
 * Standard Webhooks headers, but the key is the whole `ws_…` secret as text,
 * not base64. Messages older than 5 minutes are refused.
 */
function isSignedByWhop(body: string, headers: Headers, secret: string) {
  const id = headers.get("webhook-id") || "";
  const timestamp = headers.get("webhook-timestamp") || "";
  if (!(Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300)) return false;
  const expected = createHmac("sha256", secret)
    .update(`${id}.${timestamp}.${body}`, "utf8")
    .digest();
  return (headers.get("webhook-signature") || "").split(" ").some((entry) => {
    const [version, signature] = entry.split(",");
    const received = Buffer.from(signature || "", "base64");
    return (
      version === "v1" &&
      received.length === expected.length &&
      timingSafeEqual(received, expected)
    );
  });
}

const cents = (money: { amount: string | number } | null | undefined) =>
  parsePaymentAmountCents(money?.amount) ?? 0;

/** Our price: `total` also holds what Whop adds on top for the buyer. */
function paidAmount(payment: WhopPayment) {
  const addedTax =
    payment.tax?.behavior === "exclusive" ? cents(payment.tax.amount) : 0;
  return cents(payment.total) - addedTax - cents(payment.surcharge);
}

async function callWhop<T>(
  context: PaymentProviderContext,
  path: string,
  {
    method,
    body,
    idempotencyKey,
  }: { method?: string; body?: object; idempotencyKey?: string } = {},
): Promise<T> {
  const apiKey = context.env[envNames(context.mode).apiKey];
  const response = await context.fetch(`${API_BASE[context.mode]}${path}`, {
    method: method ?? (body ? "POST" : "GET"),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Api-Version-Date": API_VERSION,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  const answer = (await response.json().catch(() => undefined)) as
    | (T & { error?: { message?: string } })
    | undefined;
  if (!response.ok || !answer) {
    throw new Error(
      `Whop: ${answer?.error?.message || `request failed (${response.status})`}`,
    );
  }
  return answer;
}

/** A checkout with its own hidden price, so its sales can be found again. */
function createWhopCheckout(
  context: PaymentProviderContext,
  input: {
    id: string;
    title: string;
    currency: string;
    successUrl: string;
    variant: object;
    metadata: Record<string, string>;
  },
) {
  return callWhop<WhopCheckout>(context, "/checkout_configurations", {
    idempotencyKey: input.id,
    body: {
      variant: {
        title: input.title.slice(0, 80),
        currency: input.currency.toLowerCase(),
        // Not listed on the seller's Whop page.
        visibility: "hidden",
        ...input.variant,
      },
      metadata: input.metadata,
      // Whop sends buyers only to https addresses.
      redirect_url: input.successUrl.startsWith("https://")
        ? input.successUrl
        : undefined,
    },
  });
}

/** A renewal price must belong to a product; one-time prices need none. */
async function findOrCreateProduct(
  context: PaymentProviderContext,
  rawTitle: string,
) {
  const title = rawTitle.slice(0, 40);
  // Without `account_id` Whop searches the public marketplace, never the
  // seller's own products, so a copy was made on every checkout.
  // Search is sometimes down (the sandbox says so); a new product still works.
  const found = await callWhop<{ id: string }>(context, "/accounts/me")
    .then((account) =>
      callWhop<WhopList<WhopProduct>>(
        context,
        `/products?account_id=${encodeURIComponent(account.id)}&query=${encodeURIComponent(title)}&first=50`,
      ),
    )
    .catch(() => undefined);
  const existing = found?.data.find((product) => product.title === title);
  if (existing) return existing.id;
  const created = await callWhop<WhopProduct>(context, "/products", {
    body: { title, visibility: "hidden" },
  });
  return created.id;
}

const embedFor = (
  context: PaymentProviderContext,
  checkout: WhopCheckout,
  email: string,
) => ({
  kind: "whop" as const,
  checkoutId: checkout.id,
  sandbox: context.mode === "sandbox",
  email,
});

/** `plan_…:recordId`: all that is needed to read the subscription back. */
function parseReference(reference: string) {
  const [variantId, recordId] = reference.split(":");
  if (!variantId || !recordId) throw new Error("Subscription not found");
  return { variantId, recordId };
}

async function findMembership(
  context: PaymentProviderContext,
  variantId: string,
) {
  const query = `variant_id=${encodeURIComponent(variantId)}&first=1`;
  const [all, paused] = await Promise.all(
    [query, `${query}&status=paused`].map((filter) =>
      callWhop<WhopList<WhopMembership>>(context, `/memberships?${filter}`),
    ),
  );
  const membership = all.data[0];
  // A paused membership still reads as active; only the filter tells.
  return membership && { ...membership, paused: paused.data.length > 0 };
}

function subscriptionStatus(
  membership: (WhopMembership & { paused: boolean }) | undefined,
): SubscriptionState["status"] {
  if (!membership || membership.status === "scheduled") return "pending";
  if (membership.status === "canceled") return "cancelled";
  if (membership.status === "expired" || membership.status === "completed") {
    return "expired";
  }
  if (membership.cancel_at_period_end) return "cancelled";
  if (membership.paused || membership.status === "unresolved") {
    return "suspended";
  }
  // `past_due` is Whop's grace period while it retries the card.
  return "active";
}

export default definePaymentProvider({
  id: "whop",
  cardForm: true,
  name: "Whop",
  typicalFee: { percent: 270, fixed: 30, currency: "USD" },
  env: { sandbox: envFor("sandbox"), live: envFor("live") },
  allowedHosts: ["sandbox-api.whop.com", "api.whop.com"],
  setupSteps: [
    "Sandbox uses a separate account at sandbox.whop.com; real payments use whop.com.",
    "Under Developer, create an Account API key. The Admin role is the simplest.",
    "Put the API key in the environment variable above, then press Set up webhook.",
    "To add the webhook by hand instead, choose payment.succeeded, payment.failed, membership.activated and membership.updated, and copy its secret (ws_…) into the environment variable.",
  ],

  async setupWebhook(context, { webhookUrl }) {
    // Whop wants the account named; the key can say which one it is.
    const account = await callWhop<{ id: string }>(context, "/accounts/me");
    const { data: existing } = await callWhop<WhopList<WhopHook>>(
      context,
      `/webhooks?account_id=${encodeURIComponent(account.id)}&first=100`,
    );
    const created = await callWhop<WhopHook>(context, "/webhooks", {
      body: {
        url: webhookUrl,
        resource_id: account.id,
        events: WEBHOOK_EVENTS,
        title: "PayMug",
        api_version_date: API_VERSION,
      },
    });
    if (!created.webhook_secret) {
      throw new Error("Whop returned no webhook secret");
    }
    // Old ones for this address would now fail the signature check.
    for (const hook of existing.filter((item) => item.url === webhookUrl)) {
      await callWhop(context, `/webhooks/${encodeURIComponent(hook.id)}`, {
        method: "DELETE",
      });
    }
    return { secret: created.webhook_secret };
  },

  async createCheckout(context, input) {
    const checkout = await createWhopCheckout(context, {
      id: input.orderId,
      title: input.productName,
      currency: input.currency,
      successUrl: input.successUrl,
      variant: { billing_type: "one_time", initial_price: input.amount / 100 },
      metadata: { [ORDER_KEY]: input.orderId },
    });
    return {
      url: checkout.purchase_url,
      embed: embedFor(context, checkout, input.customerEmail),
    };
  },

  subscriptions: {
    async createCheckout(context, input) {
      if (input.introductory) {
        throw new Error("Whop cannot discount only the first payments");
      }
      const productId = await findOrCreateProduct(context, input.productName);
      const checkout = await createWhopCheckout(context, {
        id: input.recordId,
        title: input.productName,
        currency: input.currency,
        successUrl: input.successUrl,
        variant: {
          billing_type: "renewal",
          product_id: productId,
          renewal_price: input.amount / 100,
          billing_period:
            PERIOD_DAYS[input.interval.unit] * input.interval.count,
          trial_period_days: input.trialDays || undefined,
          force_create_new_plan: true,
        },
        metadata: { [RECORD_KEY]: input.recordId },
      });
      if (!checkout.variant?.id) throw new Error("Whop returned no price id");
      return {
        url: checkout.purchase_url,
        reference: `${checkout.variant.id}:${input.recordId}`,
        embed: embedFor(context, checkout, input.customerEmail),
      };
    },

    async getSubscription(context, reference) {
      const { variantId, recordId } = parseReference(reference);
      const [membership, payments] = await Promise.all([
        findMembership(context, variantId),
        callWhop<WhopList<WhopPayment>>(
          context,
          `/payments?variant_id=${encodeURIComponent(variantId)}&status=paid&first=50`,
        ),
      ]);
      return {
        recordId,
        status: subscriptionStatus(membership),
        payments: payments.data.map((payment) => ({
          id: payment.id,
          amount: paidAmount(payment),
          currency: payment.currency || "",
          paidAt: payment.paid_at || new Date().toISOString(),
        })),
      };
    },

    async changeState(context, reference, action) {
      const membership = await findMembership(
        context,
        parseReference(reference).variantId,
      );
      if (!membership) {
        // Nothing was bought, so there is nothing to cancel.
        if (action === "cancel") return;
        throw new Error("This subscription has not started");
      }
      const path = `/memberships/${encodeURIComponent(membership.id)}`;
      const keep = (cancel: boolean) =>
        callWhop(context, path, {
          method: "PATCH",
          body: { cancel_at_period_end: cancel },
        });
      if (action === "cancel") {
        await keep(true);
      } else if (action === "suspend") {
        await callWhop(context, `${path}/pause`, { method: "POST" });
      } else {
        if (membership.cancel_at_period_end) await keep(false);
        if (membership.paused) {
          await callWhop(context, `${path}/resume`, { method: "POST" });
        }
      }
    },
  },

  async parseWebhook(context, request) {
    const body = await request.text();
    const secret = context.env[envNames(context.mode).webhookSecret];
    if (!isSignedByWhop(body, request.headers, secret)) {
      throw new WebhookSignatureError("Invalid Whop signature");
    }
    const { type, data } = JSON.parse(body) as WhopWebhook;
    const isPayment =
      type === "payment.succeeded" || type === "payment.failed";
    if (
      !data ||
      (!isPayment &&
        type !== "membership.activated" &&
        type !== "membership.updated")
    ) {
      return null;
    }
    // The seller's other Whop sales carry nothing of ours.
    const recordId = data.metadata?.[RECORD_KEY];
    if (typeof recordId === "string" && recordId && data.variant_id) {
      return {
        type: "subscription",
        reference: `${data.variant_id}:${recordId}`,
        // One subscription sends several events; only a payment sends emails.
        recordCharges: type === "payment.succeeded",
      };
    }
    const orderId = data.metadata?.[ORDER_KEY];
    if (!isPayment || typeof orderId !== "string" || !orderId) return null;
    if (type === "payment.failed") {
      return {
        type: "failed",
        orderId,
        message: data.failure_message || "Whop payment failed",
        details: data,
      };
    }
    return {
      type: "paid",
      orderId,
      amount: paidAmount(data),
      currency: data.currency || "",
    };
  },
});
