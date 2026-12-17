---
title: Payment setup
audience: store-owners-and-operators
render: web
last-verified: 2026-08-26
---

# Payment setup

Paymug lets you connect PayPal or Stripe. The payment provider receives the
payment. Paymug records the order and manages delivery.

## Safe setup

1. Use test mode first.
2. Create sandbox/test credentials with PayPal or Stripe.
3. Add the credentials to the Paymug deployment.
4. Choose the provider in Dashboard → Payments.
5. Configure and verify provider webhooks.
6. Complete a test checkout.
7. Switch to live mode only after the test order and delivery work.

Keep test and live credentials separate. Never put payment secrets in a product,
browser code, API request, or support message.

## How it opens

On a provider's page in Settings > Payments, **How it opens** sets what buyers
see when they pay with it:

- Card providers (Whop, Vezmo): card form on the page, in a pop-up, or the
  provider's page in the same or a new tab. Default: on the checkout page, and
  a pop-up on invoices and the payment switcher.
- Stripe: Stripe's card form on the checkout page or in a pop-up, or Stripe's
  page in the same or a new tab (default: same tab). The card form needs the
  publishable key (see below). Invoices always use Stripe's page.
- PayPal subscriptions and other hosted providers: the provider's page in the
  same or a new tab (default: same tab).
- PayPal one-time payments always use PayPal's own buttons. Bank transfers show
  their details on the page. Neither has this setting.

Test and live keep separate choices. With the website embed, "same tab" takes
the buyer off your website.

## Stripe card form on your page

1. In Stripe (test mode for the sandbox), open Developers > API keys and copy
   the **publishable** key (`pk_test_…` or `pk_live_…`).
2. Set it as `STRIPE_SANDBOX_PUBLISHABLE_KEY` or `STRIPE_LIVE_PUBLISHABLE_KEY`
   and redeploy. It is not secret.
3. In Settings > Payments > Stripe, set **How it opens** to card form on the
   page or in a pop-up, and press Save.

The buyer clicks the Stripe button and the card form appears (in place, or in
a pop-up that covers your page when embedded). No key means buyers still go to
Stripe's page. Testing: use card `4242 4242 4242 4242`, any future date, any CVC.

**Apple Pay and Google Pay** show inside this form when:
- You press **Register this site for wallets** on the Stripe setup page (once
  per mode). It adds your Paymug address to Stripe's payment method domains.
  If it fails, add the domain yourself in Stripe: Settings > Payment methods >
  Payment method domains.
- Apple Pay and Google Pay are on in Stripe's payment method settings.
- The buyer uses Safari with a card in Wallet (Apple Pay) or Chrome with a
  saved card (Google Pay). Both need https, so they do not show on localhost.

## SePay (Vietnam, VND)

SePay is a third provider option. It supports one-time products priced in VND
only (no subscriptions). Set `SEPAY_{SANDBOX|LIVE}_MERCHANT_ID`,
`SEPAY_{SANDBOX|LIVE}_SECRET_KEY` and `SEPAY_{SANDBOX|LIVE}_IPN_SECRET`, then
in SePay → Cổng thanh toán → Cấu hình set the IPN URL shown in Dashboard →
Payments and the IPN auth type to `SECRET_KEY` with the same secret. Orders
are marked paid when SePay sends `ORDER_PAID`.
