import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseCheckoutCustomData,
  parseInitialCheckoutEmail,
} from "../src/lib/checkout-custom-data";
import {
  productRedirectUrlSchema,
  resolveProductRedirectUrl,
} from "../src/lib/product-redirect-url";

test("email prefill accepts only plain emails", () => {
  assert.equal(parseInitialCheckoutEmail(" jane@example.com "), "jane@example.com");
  assert.equal(parseInitialCheckoutEmail(["a@b.co", "c@d.co"]), "c@d.co");
  assert.equal(parseInitialCheckoutEmail("nope"), undefined);
  assert.equal(parseInitialCheckoutEmail('"><script>@x.co'), undefined);
  assert.equal(parseInitialCheckoutEmail(undefined), undefined);
});

test("product redirect URL supports custom placeholders", () => {
  const url = resolveProductRedirectUrl(
    "https://app.example.com/r?o=[order_id]&e=[email]&w=[custom][workspace_id]&m=[custom][missing]",
    {
      orderId: "o1",
      email: "a+b@example.com",
      productId: "p1",
      custom: { workspace_id: "w 1&x=[order_id]" },
    },
  );
  assert.equal(
    url,
    "https://app.example.com/r?o=o1&e=a%2Bb%40example.com&w=w%201%26x%3D%5Border_id%5D&m=",
  );
  assert.equal(
    resolveProductRedirectUrl("https://x.com/[custom][__proto__]", {
      orderId: "o",
      email: "e",
      productId: "p",
      custom: {},
    }),
    "https://x.com/",
  );
});

test("product redirect URL schema validates placeholders", () => {
  assert.equal(
    productRedirectUrlSchema.safeParse("https://x.com/?w=[custom][workspace_id]&o=[order_id]").success,
    true,
  );
  assert.equal(productRedirectUrlSchema.safeParse("https://[custom][ws].x.com/").success, true);
  assert.equal(productRedirectUrlSchema.safeParse("https://x.com/?a=[unknown]").success, false);
  assert.equal(productRedirectUrlSchema.safeParse("https://x.com/?a=[custom][bad name]").success, false);
  assert.equal(productRedirectUrlSchema.safeParse("ftp://x.com/").success, false);
});
