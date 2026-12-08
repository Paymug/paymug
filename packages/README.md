# Plugins

Optional payment providers live here. PayPal and Stripe are built into the app. SePay is a plugin.

## Add a provider

1. Create `packages/plugin-<id>/src/index.ts` with a default export made by `definePaymentProvider`.
2. Add `"<id>"` to `plugins` in `paymug.plugins.json`.
3. Run `npm run plugins` (also runs before `dev` and `build`), then redeploy.

A provider that is not listed is not part of the build.

## Rules

- A plugin imports only `@paymug/plugin-sdk`, `node:crypto` and its own files. The build fails otherwise.
- It reads only the environment variables it declares, and calls only the hosts it declares (use `context.fetch`).
- It never changes orders. The app checks amount and currency, then delivers the purchase.
- `parseWebhook` must verify the sender and throw `WebhookSignatureError` when it is wrong.

These rules keep plugins tidy. They are not a sandbox: list only code you trust.

## Subscriptions

Add `subscriptions` (`createCheckout`, `getSubscription`, `changeState`) to sell recurring products.
Without it, the provider takes one-time payments only. SePay has none.

The webhook only says "this subscription changed". The app then calls `getSubscription` and records
what is new: trial start, charges and status. A charge whose amount or currency differs from what the
buyer agreed to is logged and skipped. Subscriptions created by hand in the dashboard still use PayPal.

## Webhook URL

`/api/webhooks/plugins/<id>/<userId>/<mode>`, shown on the Payments settings page.
SePay keeps its earlier `/api/webhooks/sepay/<userId>/<mode>`.
