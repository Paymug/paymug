import type { Product } from "./types";

export interface CheckoutPricing {
  subtotal: number;
  discountAmount: number;
  transactionFeeAmount: number;
  total: number;
}

export type TransactionFeeProduct = Pick<
  Product,
  "price" | "transactionFeeType" | "transactionFeeValue"
>;

/** A payment provider's own fee. Replaces the store fee when set. */
export interface ProviderFee {
  /** "provider" mirrors what the provider charges; "flat" is one amount. */
  type: "provider" | "flat";
  /** Hundredths of a percent: 290 is 2.9%. Zero for a flat fee. */
  percent: number;
  /** Hundredths of the currency unit. */
  fixed: number;
}
