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
import type { PayPalMode } from "./types";

const storeKey = (storeId: string) => `store-payments:${storeId}`;
const productKey = (productId: string) => `product-payments:${productId}`;
const countryKey = (storeId: string, pluginId: string) =>
  `plugin-countries:${storeId}:${pluginId}`;

async function readValue(key: string): Promise<unknown> {
  const db = await getDb();
  const row = await db.query.appMeta.findFirst({ where: eq(appMeta.key, key) });
  return row ? JSON.parse(row.value) : undefined;
}

async function writeValue(key: string, value: unknown) {
  const db = await getDb();
  const values = {
    value: JSON.stringify(value),
    updatedAt: new Date().toISOString(),
  };
  await db
    .insert(appMeta)
    .values({ key, ...values })
    .onConflictDoUpdate({ target: appMeta.key, set: values });
}

function toIds(value: unknown) {
  return Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : [];
}

export function isKnownPaymentMethod(id: string) {
  return Boolean(getPlugin(id, "payment"));
}

/** Methods the store offers. Stores that never chose keep their one provider. */
export async function getStorePaymentMethods(store: {
  id: string;
  paymentGateway: string;
}) {
  const saved = toIds(await readValue(storeKey(store.id)));
  return saved.length ? saved : [store.paymentGateway];
}

export async function saveStorePaymentMethods(storeId: string, ids: string[]) {
  await writeValue(storeKey(storeId), ids);
}

/** Null when the product follows the store. */
export async function getProductPaymentMethods(productId: string) {
  const saved = toIds(await readValue(productKey(productId)));
  return saved.length ? saved : null;
}

export async function saveProductPaymentMethods(
  productId: string,
  ids: string[] | null,
) {
  if (ids?.length) return writeValue(productKey(productId), ids);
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
): Promise<CountryRule> {
  return parseCountryRule(await readValue(countryKey(storeId, pluginId)));
}

export async function saveCountryRule(
  storeId: string,
  pluginId: string,
  input: unknown,
) {
  await writeValue(countryKey(storeId, pluginId), parseCountryRule(input));
}

/** The product's methods that this buyer's country may use. */
export async function listCheckoutMethods(
  product: { id: string; storeId?: string },
  store: { id: string; paymentGateway: string },
  headers: Headers,
) {
  const ids =
    (await getProductPaymentMethods(product.id)) ??
    (await getStorePaymentMethods(store));
  const country = getBuyerCountry(headers);
  const allowed = await Promise.all(
    ids.map(async (id) => {
      if (!getPlugin(id, "payment")) return false;
      return isCountryAllowed(await getCountryRule(store.id, id), country);
    }),
  );
  return ids.filter((_, index) => allowed[index]);
}

export async function isCheckoutMethodAllowed(
  product: { id: string; storeId?: string },
  store: { id: string; paymentGateway: string } | undefined,
  method: string,
  headers: Headers,
) {
  if (!store) return false;
  return (await listCheckoutMethods(product, store, headers)).includes(method);
}

/** True when at least one of the store's methods can take payments. */
export async function hasReadyPaymentMethod(
  store: { id: string; paymentGateway: string } | undefined,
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
