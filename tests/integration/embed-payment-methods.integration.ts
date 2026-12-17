/**
 * Two products with different payment methods each list their own, which is
 * what two embed boxes on one page show. Run: npm run test:integration
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { Miniflare } from "miniflare";

const CF = Symbol.for("__cloudflare-context__");
let mf: Miniflare;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let d1: any;

before(async () => {
  mf = new Miniflare({
    modules: true,
    script: "export default { fetch() { return new Response('ok'); } }",
    d1Databases: { DB: "embed-methods-test" },
  });
  d1 = await mf.getD1Database("DB");
  const journal = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")) as {
    entries: Array<{ tag: string }>;
  };
  for (const entry of journal.entries) {
    const sql = readFileSync(`drizzle/${entry.tag}.sql`, "utf8");
    for (const statement of sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean)) {
      await d1.prepare(statement).run();
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any)[CF] = {
    env: { DB: d1, ENCRYPTION_SECRET: "test-secret", AUTH_SECRET: "auth" },
    ctx: { waitUntil() {}, passThroughOnException() {} },
    cf: {},
  };
});

after(async () => {
  await mf?.dispose();
});

test("each product lists its own payment methods", async () => {
  const { listCheckoutMethods, saveProductPaymentMethods } = await import(
    "../../src/lib/payment-methods"
  );
  const store = { id: "store-1", paymentGateway: "paypal", environment: "live" as const };
  await saveProductPaymentMethods("product-a", ["paypal"]);
  await saveProductPaymentMethods("product-b", ["stripe", "paypal"]);
  const headers = new Headers();
  const a = await listCheckoutMethods({ id: "product-a" }, store, headers);
  const b = await listCheckoutMethods({ id: "product-b" }, store, headers);
  const followsStore = await listCheckoutMethods({ id: "product-c" }, store, headers);
  assert.deepEqual(a, ["paypal"]);
  assert.deepEqual(new Set(b), new Set(["stripe", "paypal"]));
  assert.notDeepEqual(a, b);
  assert.deepEqual(followsStore, ["paypal"]);
});
