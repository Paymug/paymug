/** Client-safe formatting helpers (no next/headers, no DB). */

export function formatMoney(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** "paypal" → "PayPal", "some-plugin" → "Some-plugin". */
export function formatGatewayName(gateway: string): string {
  if (gateway === "paypal") return "PayPal";
  return gateway.charAt(0).toUpperCase() + gateway.slice(1);
}
