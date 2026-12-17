import type {
  CheckoutDisplay,
  CheckoutDisplayPlugin,
} from "./checkout-display.types";

/** The choices a provider supports. Bank details always show on the page. */
export function getCheckoutDisplayOptions(
  plugin: CheckoutDisplayPlugin,
): CheckoutDisplay[] {
  if (plugin.transfer) return [];
  return plugin.cardForm || plugin.embeddedCheckout
    ? ["inline", "popup", "same_tab", "new_tab"]
    : ["same_tab", "new_tab"];
}

/** Undefined means nothing is saved: each screen keeps its own default. */
export function parseCheckoutDisplay(
  input: unknown,
  plugin: CheckoutDisplayPlugin,
): CheckoutDisplay | undefined {
  return getCheckoutDisplayOptions(plugin).find((option) => option === input);
}

/** True when the provider's own page is used instead of its card form. */
export function opensProviderPage(display: CheckoutDisplay | undefined) {
  return display === "same_tab" || display === "new_tab";
}
