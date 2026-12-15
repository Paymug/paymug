import assert from "node:assert/strict";
import test from "node:test";
import { calculateCheckoutPricing } from "../src/lib/product-pricing";

const product = {
  price: 10000,
  transactionFeeType: "fixed" as const,
  transactionFeeValue: 100,
};

test("uses the store fee when the provider has none", () => {
  assert.equal(calculateCheckoutPricing(product).total, 10100);
});

test("a provider rate leaves the seller the full price", () => {
  const rate = { type: "provider" as const, percent: 290, fixed: 30 };
  const { total } = calculateCheckoutPricing(product, 0, product.price, rate);
  assert.equal(total, 10330);
  assert.equal(total - Math.round(total * 0.029) - 30, product.price);
});

test("a flat fee replaces the store fee, and free stays free", () => {
  const flat = { type: "flat" as const, percent: 0, fixed: 250 };
  assert.equal(calculateCheckoutPricing(product, 0, 10000, flat).total, 10250);
  assert.equal(calculateCheckoutPricing(product, 10000, 10000, flat).total, 0);
});
