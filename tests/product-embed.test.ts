import assert from "node:assert/strict";
import test from "node:test";
import {
  buildEmbedSnippet,
  getEmbedPagePath,
  isEmbedPath,
} from "../src/lib/product-embed.utils";
import { getEmbedSource } from "../src/lib/embed-source.utils";
import { isReservedStorefrontSlug } from "../src/lib/storefront-slug.utils";

test("the snippet points at the store and marks test products", () => {
  const live = buildEmbedSnippet({
    origin: "https://shop.example.com/",
    product: "my-book",
    environment: "live",
  });
  assert.equal(
    live,
    '<div data-paymug-product="my-book"></div>\n<script src="https://shop.example.com/embed.js" async></script>',
  );
  const test = buildEmbedSnippet({
    origin: "https://shop.example.com",
    product: "my-book",
    environment: "sandbox",
  });
  assert.match(test, /data-paymug-mode="sandbox"/);
});

test("test products load from the sandbox address", () => {
  assert.equal(
    getEmbedPagePath({ origin: "", product: "a b", environment: "live" }),
    "/embed/a%20b",
  );
  assert.equal(
    getEmbedPagePath({ origin: "", product: "x", environment: "sandbox" }),
    "/sandbox/embed/x",
  );
});

test("embed pages are told apart, in both modes", () => {
  assert.equal(isEmbedPath("/embed/x"), true);
  assert.equal(isEmbedPath("/sandbox/embed/checkout/success"), true);
  assert.equal(isEmbedPath("/p/embed"), false);
  assert.equal(isEmbedPath("/checkout/success"), false);
});

test("a custom page cannot take the embed address", () => {
  assert.equal(isReservedStorefrontSlug("embed"), true);
});

test("the snippet carries the chosen options and escapes them", () => {
  const code = buildEmbedSnippet({
    origin: "https://shop.example.com",
    product: "p1",
    environment: "live",
    email: "jane@example.com",
    discount: "SAVE10",
    variant: "pro",
    ref: "friend",
    custom: { workspace_id: "it's \"w1\"", empty: "" },
  });
  assert.match(code, /data-paymug-email="jane@example.com"/);
  assert.match(code, /data-paymug-discount="SAVE10"/);
  assert.match(code, /data-paymug-variant="pro"/);
  assert.match(code, /data-paymug-ref="friend"/);
  assert.match(code, /data-paymug-custom='\{"workspace_id":"it&#39;s \\"w1\\""\}'/);
  assert.doesNotMatch(code, /empty/);
});

test("the pop-up switch adds one attribute", () => {
  const code = buildEmbedSnippet({
    origin: "https://shop.example.com",
    product: "p1",
    environment: "live",
    popup: true,
  });
  assert.match(code, /data-paymug-popup="true"/);
});

test("the embed source is the seller page without query or www", () => {
  assert.equal(
    getEmbedSource("https://www.example.com/blog/post/?utm=1#top"),
    "example.com/blog/post",
  );
  assert.equal(getEmbedSource("https://example.com/"), "example.com");
  assert.equal(getEmbedSource("javascript:alert(1)"), undefined);
  assert.equal(getEmbedSource("nope"), undefined);
  assert.equal(getEmbedSource(undefined), undefined);
});
