---
title: Embed checkout on your website
audience: store-owners-and-operators
render: web
last-verified: 2026-12-15
---

# Embed checkout on your website

Take payments on your own site. Buyers pay in a box on your page and never
open the Paymug checkout page.

## Get the code

1. Open **Settings > Embed** (or a product's **Embed** section).
2. Pick a published product.
3. Set options if you want (below).
4. Copy the code and paste it where the payment box should appear.

```html
<div data-paymug-product="PRODUCT_ID"></div>
<script src="https://your-store.example/embed.js" async></script>
```

- The preview on the left shows how the box looks.
- Draft products show "This product is not available." Publish first.
- Test mode gives test code (`data-paymug-mode="sandbox"`). No real money moves.

## Use the product ID

- The code uses the product ID, not the link name (slug).
- Renaming the product link never breaks pasted code.
- Each box shows that product's own price and payment methods.
- Several boxes with different products on one page work.

## Options

Set these in the panel on the right, under **Prefilled details**. They become
attributes on the `div`. The panel remembers your choices in this browser, so
it opens the same next time:

| Option | Attribute | What it does |
| --- | --- | --- |
| Email | `data-paymug-email` | Fills the email field. The buyer can change it. |
| Discount code | `data-paymug-discount` | Applies a code. |
| Variant | `data-paymug-variant` | Picks a product option. |
| Affiliate code | `data-paymug-ref` | Credits an affiliate. |
| Custom data | `data-paymug-custom` | Saved on the order and sent in webhooks as `data.custom`. JSON, for example `'{"workspace_id":"w1"}'`. |
| Pop-up payment | `data-paymug-popup="true"` | Card providers like Whop show a Pay button that opens their form in a pop-up. |
| Product content | `data-paymug-content="left"` or `"right"` | Shows the product image and description beside the payment box. Leave out for the payment box alone. |

## What the buyer sees

- While loading, grey shapes show where the content will be, so the page does
  not jump. Fixed labels like "Email" and "Total" show right away.
- The box grows and shrinks to fit. No scrollbars.
- With **Product content** on, the image and description sit left or right of
  the payment box (content up to 600px wide, both centered). On narrow
  screens they stack.
- After payment the box shows the thank-you, downloads, license key and bank
  details.
- Your page gets a `paymug:paid` event on the `div`. It has the product only,
  no email or order ID. Use it for display. Webhooks stay the real proof of
  payment.

```js
document.addEventListener("paymug:paid", (event) => {
  console.log("Paid:", event.detail.product);
});
```

## How payments open

Set this per provider in **Settings > Payments**:

| Provider | Choices |
| --- | --- |
| Whop, Vezmo | On the page, pop-up, provider page (same or new tab) |
| Stripe | On the page, pop-up, provider page (same or new tab) |
| PayPal | One-time: PayPal's own buttons. Subscriptions: provider page. |
| Bank transfer | Details show in the box. |

- **Pop-up** covers your whole page. What the buyer typed is kept.
- **Same tab** moves your whole page to the provider. The buyer leaves your
  site.
- **New tab** keeps the box waiting and shows the result when paid. Pop-up
  blockers can stop it.
- The product **Redirect URL after purchase** moves your whole page.

## See where payments start

- Each box view counts as a visit to that product in **Analytics**, if store
  analytics are on.
- **Sources** shows the page the box sits on, for example
  `yoursite.com/pricing`. The query and `#` parts are left out.
- Views from the dashboard preview are not counted.

## Pages added later

Call `Paymug.scan()` after adding a new `div` to the page.

## Not included yet

- Limiting which sites can show the box.
- Providers without a pop-up: a window with live result tracking is planned.

## Problems

- **Box says "not available":** wrong ID, or the product is a draft.
- **Box stays empty:** the script address must be your store's address and must
  load. Check the browser console.
- **Pop-up does not open:** the browser blocked it. Click again, or choose
  "Same tab".
- Payment done but nothing delivered: see [Troubleshooting](troubleshooting.md).
