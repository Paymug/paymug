/** How a payment method opens at checkout. */
export type CheckoutDisplay = "inline" | "popup" | "same_tab" | "new_tab";

/** Methods with a saved choice, by method id. */
export type CheckoutDisplays = Record<string, CheckoutDisplay>;

export interface CheckoutDisplayPlugin {
  cardForm?: boolean;
  /** A page at the provider by default, with a card form on this site as a choice. */
  embeddedCheckout?: boolean;
  transfer?: unknown;
}
