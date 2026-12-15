import type {
  CheckoutPricing,
  ProviderFee,
  TransactionFeeProduct,
} from "./product-pricing.types";

export function calculateTransactionFee(
  subtotal: number,
  transactionFeeType: TransactionFeeProduct["transactionFeeType"],
  transactionFeeValue: number
): number {
  if (transactionFeeValue <= 0 || subtotal <= 0) return 0;
  return transactionFeeType === "percentage"
    ? Math.round((subtotal * transactionFeeValue) / 10000)
    : transactionFeeValue;
}

/** What the buyer pays on top: the provider's fee, or else the store's. */
export function calculateFee(
  subtotal: number,
  product: Omit<TransactionFeeProduct, "price">,
  providerFee?: ProviderFee,
): number {
  if (!providerFee) {
    return calculateTransactionFee(
      subtotal,
      product.transactionFeeType,
      product.transactionFeeValue,
    );
  }
  if (subtotal <= 0) return 0;
  // Grossed up, so the seller keeps the subtotal after the provider's cut.
  return (
    Math.round(
      ((subtotal + providerFee.fixed) * 10000) / (10000 - providerFee.percent),
    ) - subtotal
  );
}

export function calculateCheckoutPricing(
  product: TransactionFeeProduct,
  discountAmount = 0,
  price = product.price,
  providerFee?: ProviderFee,
): CheckoutPricing {
  const normalizedDiscount = Math.min(
    Math.max(0, discountAmount),
    Math.max(0, price)
  );
  const subtotal = price - normalizedDiscount;
  const transactionFeeAmount = calculateFee(subtotal, product, providerFee);

  return {
    subtotal: price,
    discountAmount: normalizedDiscount,
    transactionFeeAmount,
    total: subtotal + transactionFeeAmount,
  };
}
