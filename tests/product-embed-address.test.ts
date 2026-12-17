import assert from "node:assert/strict";
import test from "node:test";
import { needsSlugRedirect } from "../src/app/buy/[productId]/product-page.utils";

const product = { id: "abc-123", slug: "my-book" };

test("the product page sends an id address to the slug address", () => {
  assert.equal(needsSlugRedirect(product, "abc-123"), true);
  assert.equal(needsSlugRedirect(product, "my-book"), false);
});

test("the embed keeps the id address, so the box stays a box", () => {
  assert.equal(needsSlugRedirect(product, "abc-123", false), false);
});

test("a product without its own slug has nothing to redirect to", () => {
  assert.equal(needsSlugRedirect({ id: "x", slug: "" }, "x"), false);
  assert.equal(needsSlugRedirect({ id: "x", slug: "x" }, "x"), false);
});
