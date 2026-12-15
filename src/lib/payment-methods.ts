import "server-only";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appMeta } from "@/db/schema";
import {
  getBuyerCountry,
  isCountryAllowed,
  parseCountryRule,
} from "./payment-countries.utils";
import { isPluginReady } from "./payment-plugins/host";
import { getPlugin, listPlugins } from "./payment-plugins/registry";
import type { CountryRule, PaymentMethodOption } from "./payment-methods.types";
import { readModeSetting, writeModeSetting } from "./mode-settings";
import type { PayPalMode, Store } from "./types";

type StorePaymentChoice = Pick<Store, "id" | "paymentGateway" | "environment">;

const storeKey = (storeId: string) => `store-payments:${storeId}`;
const productKey = (productId: string) => `product-payments:${productId}`;
const countryKey = (storeId: string, pluginId: string) =>
  `plugin-countries:${storeId}:${pluginId}`;

function toIds(value: unknown) {
  return Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : [];
}

export function isKnownPaymentMethod(id: string) {
  return Boolean(getPlugin(id, "payment"));
}

/** Methods the store offers. Stores that never chose keep their one provider. */
export async function getStorePaymentMethods(store: StorePaymentChoice) {
  const saved = toIds(
    await readModeSetting(storeKey(store.id), store.environment),
  );
  return saved.length ? saved : [store.paymentGateway];
}

export async function saveStorePaymentMethods(
  store: StorePaymentChoice,
  ids: string[],
) {
  await writeModeSetting(storeKey(store.id), store.environment, ids);
}

/** Null when the product follows the store. */
export async function getProductPaymentMethods(productId: string) {
  const saved = toIds(await readModeSetting(productKey(productId), "live"));
  return saved.length ? saved : null;
}

export async function saveProductPaymentMethods(
  productId: string,
  ids: string[] | null,
) {
  if (ids?.length) return writeModeSetting(productKey(productId), "live", ids);
  const db = await getDb();
  await db.delete(appMeta).where(eq(appMeta.key, productKey(productId)));
}

export async function copyProductPaymentMethods(fromId: string, toId: string) {
  const ids = await getProductPaymentMethods(fromId);
  if (ids) await saveProductPaymentMethods(toId, ids);
}

export async function getCountryRule(
  storeId: string,
  pluginId: string,
  mode: PayPalMode,
): Promise<CountryRule> {
  return parseCountryRule(
    await readModeSetting(countryKey(storeId, pluginId), mode),
  );
}

export async function saveCountryRule(
  storeId: string,
  pluginId: string,
  mode: PayPalMode,
  input: unknown,
) {
  await writeModeSetting(
    countryKey(storeId, pluginId),
    mode, parseCountryRule(input));
}

/** The product's methods that this buyer's country may use. */
export async function listCheckoutMethods(
  product: { id: string; storeId?: string },
  store: StorePaymentChoice,
  headers: Headers,
) {
  const storeIds = await getStorePaymentMethods(store);
  // The store's default comes first, also in a product's own list.
  const ids = [
    ...((await getProductPaymentMethods(product.id)) ?? storeIds),
  ].sort((a, b) => Number(b === storeIds[0]) - Number(a === storeIds[0]));
  const country = getBuyerCountry(headers);
  const allowed = await Promise.all(
    ids.map(async (id) => {
      if (!getPlugin(id, "payment")) return false;
      return isCountryAllowed(await getCountryRule(store.id, id, store.environment), country);
    }),
  );
  return ids.filter((_, index) => allowed[index]);
}

export async function isCheckoutMethodAllowed(
  product: { id: string; storeId?: string },
  store: StorePaymentChoice | undefined,
  method: string,
  headers: Headers,
) {
  if (!store) return false;
  return (await listCheckoutMethods(product, store, headers)).includes(method);
}

/** True when at least one of the store's methods can take payments. */
export async function hasReadyPaymentMethod(
  store: StorePaymentChoice | undefined,
  mode: PayPalMode,
) {
  const ids = store ? await getStorePaymentMethods(store) : ["paypal"];
  const ready = await Promise.all(
    ids.map((id) => isPluginReady(id, mode, store?.id, "payment")),
  );
  return ready.some(Boolean);
}

/** Every method in this build, for the dashboard choosers. */
export async function listPaymentMethodOptions(
  storeId: string,
): Promise<PaymentMethodOption[]> {
  return Promise.all(
    listPlugins("payment").map(async ({ id, name }) => ({
      id,
      name,
      configured:
        (await isPluginReady(id, "sandbox", storeId, "payment")) ||
        (await isPluginReady(id, "live", storeId, "payment")),
    })),
  );
}
