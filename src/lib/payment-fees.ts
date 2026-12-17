import "server-only";

import { readModeSetting, writeModeSetting } from "./mode-settings";
import { getStorePaymentMethods } from "./payment-methods";
import { calculateFee } from "./product-pricing";
import type { ProviderFee } from "./product-pricing.types";
import type { PayPalMode, Product, Store } from "./types";

const feeKey = (storeId: string, pluginId: string) =>
  `plugin-fee:${storeId}:${pluginId}`;

/** Higher than any provider charges; keeps the gross-up finite. */
const MAX_PERCENT = 5000;
const MAX_FIXED = 1_000_000_000;

function parseProviderFee(input: unknown): ProviderFee | undefined {
  const fee = input as Partial<ProviderFee> | null | undefined;
  if (fee?.type !== "provider" && fee?.type !== "flat") return undefined;
  const clamp = (value: unknown, max: number) =>
    Math.min(max, Math.max(0, Math.round(Number(value) || 0)));
  return {
    type: fee.type,
    percent: fee.type === "flat" ? 0 : clamp(fee.percent, MAX_PERCENT),
    fixed: clamp(fee.fixed, MAX_FIXED),
  };
}

/** Undefined when the provider follows the store fee. */
export async function getProviderFee(
  storeId: string | undefined,
  pluginId: string,
  mode: PayPalMode,
) {
  if (!storeId) return undefined;
  return parseProviderFee(
    await readModeSetting(feeKey(storeId, pluginId), mode),
  );
}

export async function saveProviderFee(
  storeId: string,
  pluginId: string,
  mode: PayPalMode,
  input: unknown,
) {
  const fee = parseProviderFee(input);
  await writeModeSetting(feeKey(storeId, pluginId), mode, fee ?? null);
  return fee;
}

/** The fees of these methods that have their own. */
export async function getProviderFees(
  storeId: string | undefined,
  pluginIds: string[],
  mode: PayPalMode,
) {
  const fees: Record<string, ProviderFee> = {};
  await Promise.all(
    pluginIds.map(async (id) => {
      const fee = await getProviderFee(storeId, id, mode);
      if (fee) fees[id] = fee;
    }),
  );
  return fees;
}

/** True when buying any of these can cost more than its price. */
export async function storeMayAddFee(store: Store, products: Product[]) {
  const methods = await getStorePaymentMethods(store);
  const fees = await getProviderFees(store.id, methods, store.environment);
  return products.some(
    (product) =>
      product.price > 0 &&
      methods.some(
        (method) => calculateFee(product.price, product, fees[method]) > 0,
      ),
  );
}
