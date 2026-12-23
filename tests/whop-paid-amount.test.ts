import assert from "node:assert/strict";
import { test } from "node:test";
import type { PaymentProviderContext } from "@paymug/plugin-sdk";
import whop from "../packages/plugin-whop/src/index";

/** A real live payment: our price is 4.42, Whop added 0.93 tax on top. */
const payment = {
  id: "pay_1",
  currency: "usd",
  paid_at: "2026-12-22T09:34:50.598Z",
  total: { amount: "5.35" },
  surcharge: null,
  tax_amount: { amount: "0.93" },
  tax_behavior: "exclusive",
};

async function chargedAmount(taxBehavior: string) {
  const context = {
    mode: "live",
    env: { WHOP_LIVE_API_KEY: "test" },
    fetch: async (url: string) =>
      Response.json({
        data: url.includes("/payments?")
          ? [{ ...payment, tax_behavior: taxBehavior }]
          : [],
      }),
  } as unknown as PaymentProviderContext;
  const state = await whop.subscriptions!.getSubscription(context, "plan_1:rec_1");
  return state.payments[0].amount;
}

test("tax added on top is not part of our price", async () => {
  assert.equal(await chargedAmount("exclusive"), 442);
});

test("tax already in the price stays in the amount", async () => {
  assert.equal(await chargedAmount("inclusive"), 535);
});
