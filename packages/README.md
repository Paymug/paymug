# Plugins

Payment providers live here. PayPal and Stripe are always part of the build. SePay, Wise, ApiPay,
Vezmo and Whop are optional.

PayPal and Stripe use `defineBuiltInPaymentProvider`: the plugin holds their name, keys and API calls,
while their checkout screens, subscriptions and webhooks are still in `src/`.

## Add a provider

1. Create `packages/plugin-<id>/src/index.ts` with a default export made by `definePaymentProvider`.
2. Add `"<id>"` to `plugins` in `paymug.config.json`.
3. Run `npm run plugins` (also runs before `dev` and `build`), then redeploy.

An optional provider that is not listed is not part of the build.

## Rules

- A plugin imports only `@paymug/plugin-sdk`, `node:crypto` and its own files. The build fails otherwise.
- It reads only the environment variables it declares, and calls only the hosts it declares (use `context.fetch`).
- It never changes orders. The app checks amount and currency, then delivers the purchase.
- When the provider's webhook has no order id (Vezmo), return `paymentId` from `createCheckout` and
  `providerPaymentId` from `parseWebhook`.
- `parseWebhook` must verify the sender and throw `WebhookSignatureError` when it is wrong.

These rules keep plugins tidy. They are not a sandbox: list only code you trust.

## Bank and other transfers

Add `transfer` instead of `createCheckout` when the buyer sends money by hand.

- `settings` lists what the seller fills in (bank details). Saved per store; checkout stays off until
  the required fields are set. Never use it for secrets.
- The app creates a pending order and shows `transfer.details`, the amount and a reference like `PM7KQ2M9XA`.
- Optional `transfer.qrCode` returns a scan-to-pay image for the order page (ApiPay does).
- `parseWebhook` verifies the sender and returns `{ type: "transfer", paymentId, amount, currency, reference }`
  for each incoming payment, with all the text the payer could have typed in `reference`.
- The app finds the order by that reference and marks it paid when the currency matches and the amount
  covers the total. A smaller amount leaves the order pending with a note. Other payments are ignored.
- Sellers can also open a pending order in Orders and use **Mark as paid**.
- Put webhook keys in `env.webhook`, not `env.required`, so bank details alone turn checkout on.

Wise note: reading the statement needs an extra login check for accounts registered outside
US, AU, NZ, SG, CA and MY, so automatic confirmation may not work there.

## Subscriptions by transfer

Add `transfer.renewals` and `REMINDER_DAYS_FIELD` to sell subscriptions without automatic charges.

- Checkout makes a pending order, like a one-time transfer. Paying it starts the first period.
- The five-minute cron emails a pay link on each reminder day (default: 3 days before and on the last day).
- The day after the last day the subscription becomes `expired`. Paying the link still reactivates it.
- Free trials are refused. Emails need `NEXT_PUBLIC_APP_URL` and `AUTH_SECRET`.

## Subscriptions

Add `subscriptions` (`createCheckout`, `getSubscription`, `changeState`) to sell recurring products.
Without it, the provider takes one-time payments only. SePay has none.

The webhook only says "this subscription changed". The app then calls `getSubscription` and records
what is new: trial start, charges and status. A charge whose amount or currency differs from what the
buyer agreed to is logged and skipped. Subscriptions created by hand in the dashboard still use PayPal.

## Where a plugin shows up

- Each plugin has a `type`, which decides where it appears. The only type today is `payment`
  (Payments settings and checkout); `definePaymentProvider` sets it for you.
- Stores can offer several methods at once (Settings > Payments). A product can follow the store or
  choose its own.
- Every plugin has a country setting: all countries except some, or only some. It uses the buyer's
  location from Cloudflare and is checked again when checkout starts.

## Webhook URL

`/api/webhooks/plugins/<id>/<userId>/<mode>`, shown on the Payments settings page.
SePay keeps its earlier `/api/webhooks/sepay/<userId>/<mode>`.
