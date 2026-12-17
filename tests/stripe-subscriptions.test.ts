import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mapStripeSubscriptionStatus,
  stripeInvoiceOrderId,
} from "../src/lib/stripe-subscription.utils";

test("Stripe subscription statuses map to Paymug statuses", () => {
  assert.equal(mapStripeSubscriptionStatus("active"), "active");
  assert.equal(mapStripeSubscriptionStatus("trialing"), "trialing");
  assert.equal(mapStripeSubscriptionStatus("past_due"), "past_due");
  assert.equal(mapStripeSubscriptionStatus("unpaid"), "suspended");
  assert.equal(mapStripeSubscriptionStatus("paused"), "paused");
  assert.equal(mapStripeSubscriptionStatus("canceled"), "cancelled");
  assert.equal(mapStripeSubscriptionStatus("incomplete_expired"), "expired");
});

test("transient Stripe statuses leave the record alone", () => {
  assert.equal(mapStripeSubscriptionStatus("incomplete"), undefined);
  assert.equal(mapStripeSubscriptionStatus("something_new"), undefined);
});

test("invoice order ids are deterministic for webhook redelivery", () => {
  assert.equal(stripeInvoiceOrderId("in_123"), stripeInvoiceOrderId("in_123"));
  assert.notEqual(stripeInvoiceOrderId("in_123"), stripeInvoiceOrderId("in_124"));
});

test("subscription Checkout Session carries recurring, trial and discount params", async () => {
  const { createStripeCheckoutSession } = await import("@paymug/plugin-stripe/api");
  const original = globalThis.fetch;
  const bodies: Record<string, URLSearchParams> = {};
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    bodies[new URL(url).pathname] = init?.body as URLSearchParams;
    return new Response(JSON.stringify({ id: "cs_1", url: "https://x", metadata: {} }));
  }) as typeof fetch;
  try {
    await createStripeCheckoutSession({
      secretKey: "sk_test_x",
      mode: "sandbox",
      orderId: "o1",
      productName: "Pro",
      amountCents: 1000,
      currency: "USD",
      customerEmail: "a@x.com",
      successUrl: "https://s",
      cancelUrl: "https://c",
      subscription: {
        interval: "month",
        intervalCount: 3,
        trialDays: 7,
        discount: { amountOffCents: 200, duration: "once" },
      },
    });
    const session = bodies["/v1/checkout/sessions"];
    assert.equal(session.get("mode"), "subscription");
    assert.equal(session.get("line_items[0][price_data][recurring][interval]"), "month");
    assert.equal(session.get("line_items[0][price_data][recurring][interval_count]"), "3");
    assert.equal(session.get("subscription_data[trial_period_days]"), "7");
    assert.equal(session.get("subscription_data[metadata][orderId]"), "o1");
    assert.ok(session.get("discounts[0][coupon]"));
  } finally {
    globalThis.fetch = original;
  }
});

test("embedded Checkout Session asks for the on-page form and no return pages", async () => {
  const { createStripeCheckoutSession, EMBEDDED_API_VERSION } = await import(
    "@paymug/plugin-stripe/api"
  );
  const original = globalThis.fetch;
  let body: URLSearchParams | undefined;
  let headers: Record<string, string> = {};
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    body = init?.body as URLSearchParams;
    headers = init?.headers as Record<string, string>;
    return new Response(
      JSON.stringify({ id: "cs_1", url: null, client_secret: "cs_1_secret_x", metadata: {} }),
    );
  }) as typeof fetch;
  const input = {
    secretKey: "sk_test_x",
    mode: "sandbox" as const,
    orderId: "o1",
    productName: "Pro",
    amountCents: 1000,
    currency: "USD",
    customerEmail: "a@x.com",
    successUrl: "https://s",
    cancelUrl: "https://c",
  };
  try {
    const session = await createStripeCheckoutSession({ ...input, embedded: true });
    assert.equal(session.client_secret, "cs_1_secret_x");
    assert.equal(body?.get("ui_mode"), "embedded");
    assert.equal(body?.get("redirect_on_completion"), "never");
    assert.equal(body?.get("success_url"), null);
    assert.equal(body?.get("cancel_url"), null);
    assert.equal(headers["Stripe-Version"], EMBEDDED_API_VERSION);
    // The hosted page keeps its return pages and today's API version.
    await createStripeCheckoutSession(input);
    assert.equal(body?.get("ui_mode"), null);
    assert.equal(body?.get("success_url"), "https://s");
    assert.equal(headers["Stripe-Version"], undefined);
  } finally {
    globalThis.fetch = original;
  }
});

test("registering a wallet domain posts the domain to Stripe", async () => {
  const { registerStripePaymentDomain } = await import("@paymug/plugin-stripe/api");
  const original = globalThis.fetch;
  let seen: { path: string; body: string } | undefined;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    seen = { path: new URL(url).pathname, body: String(init?.body) };
    return new Response(JSON.stringify({ id: "pmd_1", enabled: true }));
  }) as typeof fetch;
  try {
    const result = await registerStripePaymentDomain("sk_test_x", "store.example.com");
    assert.deepEqual(result, { id: "pmd_1", enabled: true });
    assert.equal(seen?.path, "/v1/payment_method_domains");
    assert.equal(seen?.body, "domain_name=store.example.com");
  } finally {
    globalThis.fetch = original;
  }
});
