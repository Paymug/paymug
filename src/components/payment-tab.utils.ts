import type { CheckoutDisplay } from "@/lib/checkout-display.types";

/**
 * Opens the tab for "new tab" providers. Call it in the click itself, or pop-up
 * blockers stop it. Null means pay in this tab, also when it was blocked.
 */
export function openPaymentTab(display: CheckoutDisplay | undefined) {
  if (display !== "new_tab") return null;
  // Named so a posted form can be aimed at it.
  return window.open("", `paymug-pay-${Math.random().toString(36).slice(2)}`);
}

export async function fetchOrderStatus(orderId: string) {
  const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/public`);
  if (!response.ok) return undefined;
  const data = (await response.json()) as { order?: { status?: string } };
  return data.order?.status;
}
