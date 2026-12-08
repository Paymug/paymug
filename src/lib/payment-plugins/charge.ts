import "server-only";

import type {
  PaymentProviderPlugin,
  PluginSettings,
} from "@paymug/plugin-sdk";
import { listProductConversions } from "@/lib/currencies";
import { convertAmount } from "@/lib/currency.utils";
import type { Product } from "@/lib/types";

/**
 * The currency this plugin takes this payment in: the product's own when it can,
 * otherwise the first converted one that works. Undefined when none does.
 */
export async function resolvePluginCharge(
  plugin: PaymentProviderPlugin,
  settings: PluginSettings,
  product: Product,
  amount: number,
) {
  if (plugin.builtIn) return undefined;
  const options = [
    { currency: product.currency.toUpperCase(), factor: 1 },
    ...(await listProductConversions(product)),
  ];
  for (const option of options) {
    const { currency } = option;
    const converted = currency !== product.currency.toUpperCase();
    const total = converted ? convertAmount(amount, option) : amount;
    if (
      (plugin.currencies && !plugin.currencies.includes(currency)) ||
      plugin.checkAmount?.(total, currency) ||
      plugin.transfer?.unavailable?.(settings, { amount: total, currency })
    ) {
      continue;
    }
    return { amount: total, currency, factor: option.factor, converted };
  }
  return undefined;
}

/** Order fields that record a converted payment. */
export function chargeFields(
  charge: { amount: number; currency: string; converted: boolean } | undefined,
) {
  return charge?.converted
    ? { chargeAmount: charge.amount, chargeCurrency: charge.currency }
    : {};
}
