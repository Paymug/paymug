audience: coding-ai-and-support
render: plain
public-root: /

# Embed workflows

Use this to put a Paymug payment box on a seller's website. Use test mode first.

## Facts

- The box is an iframe made by `https://<store>/embed.js`. No other library.
- The page inside the iframe is `/embed/<productId>`. Test mode is
  `/sandbox/embed/<productId>`.
- Name the product by its **ID**, never its slug. Slugs can change.
- Only published products load. Anything else shows "This product is not
  available."
- Each box shows that product's own payment methods, price and fees.

## Add a box

1. Ask for the Paymug base URL and the product ID (Dashboard → Settings → Embed
   shows ready code).
2. Add this where the box goes:

```html
<div data-paymug-product="PRODUCT_ID"></div>
<script src="https://BASE_URL/embed.js" async></script>
```

3. For a test product add `data-paymug-mode="sandbox"` to the `div`.
4. Open the page and confirm the box loads and resizes.

## Attributes on the `div`

| Attribute | Meaning |
| --- | --- |
| `data-paymug-product` | Required. Product ID. |
| `data-paymug-mode` | `sandbox` for test products. Leave out for live. |
| `data-paymug-email` | Prefill buyer email. |
| `data-paymug-discount` | Prefill discount code. |
| `data-paymug-variant` | Pick a product option. |
| `data-paymug-ref` | Affiliate code. |
| `data-paymug-custom` | JSON object, saved on the order, sent as `data.custom` in webhooks. |
| `data-paymug-popup` | `true`: card providers (Whop, Vezmo) show a Pay button that opens a pop-up. |
| `data-paymug-content` | `left` or `right`: show the product image and description beside the payment box (max 600px wide, stacked on narrow screens). Leave out for the payment box alone. |

- Escape quotes in values. Use single quotes around the JSON in
  `data-paymug-custom`.
- Several boxes per page work. After adding a `div` later, call
  `Paymug.scan()`.

## Analytics

- A box view is one visit with path `/embed/<productId>`. It counts toward
  that product's page visits.
- The visit source is the seller page: `host/path` of the page holding the
  box, without query or `#`.
- Needs store analytics on. The dashboard preview sends `data-paymug-preview`
  and is not counted. Do not set it on a real site.

## Know when it was paid

```js
document.addEventListener("paymug:paid", (e) => {
  // e.detail.product only. No email or order ID.
});
```

- Use the event for display only.
- Confirm payment with the outbound webhook or `GET /api/v1/orders`.
  Never grant access from the event.

## How payments open

Per provider, Dashboard → Settings → Payments → provider → How it opens:

- Whop, Vezmo: on the page, pop-up, provider page (same or new tab).
- Stripe: on the page, pop-up, provider page. Card form needs a Stripe
  publishable key. See the Stripe notes in the payment setup guide.
- PayPal: one-time uses PayPal's own buttons; subscriptions use the provider
  page.
- Bank transfer: details show in the box.
- "Same tab" moves the seller's whole page to the provider.
- "New tab" keeps the box waiting and polls the order.

## Test a box

1. Use a test product (`data-paymug-mode="sandbox"`).
2. Use test payment details only. Never enter real card or account data.
3. Free products (100% discount) complete without a provider and show the
   thank-you inside the box.
4. Check the order appears in test mode and the webhook fires.
5. Report the page tested, mode used, and test orders left to delete.

## Not supported yet

- Limiting which sites can show the box.
- A tracked window for providers without a pop-up.

## Common problems

- "This product is not available": wrong ID or the product is a draft.
- Empty box: `embed.js` address wrong or blocked. Read the browser console.
- Pop-up blocked: the browser needs a real click. Try "Same tab".
- Paid but nothing delivered: see [Troubleshooting](/docs/troubleshooting.md).
