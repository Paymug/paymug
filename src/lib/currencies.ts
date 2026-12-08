import "server-only";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appMeta } from "@/db/schema";
import { findProductById } from "./db";
import {
  parseCurrencyRates,
  type CurrencyConversion,
  type CurrencyRate,
} from "./currency.utils";
import { readModeSetting, writeModeSetting } from "./mode-settings";
import { getStoreById } from "./stores";
import type { PayPalMode, Product } from "./types";

const ratesKey = (storeId: string) => `store-currencies:${storeId}`;
const pricesKey = (productId: string) => `product-currencies:${productId}`;

export async function getCurrencyRates(storeId: string, mode: PayPalMode) {
  return parseCurrencyRates(await readModeSetting(ratesKey(storeId), mode));
}

export async function saveCurrencyRates(
  storeId: string,
  mode: PayPalMode,
  rates: CurrencyRate[],
) {
  await writeModeSetting(ratesKey(storeId), mode, rates);
}

/** A product's own prices, in hundredths, by currency code. */
export async function getProductCurrencyPrices(
  productId: string,
): Promise<Record<string, number>> {
  // Each mode has its own product, so one row per product is enough.
  const saved = await readModeSetting(pricesKey(productId), "live");
  return Object.fromEntries(
    Object.entries((saved || {}) as Record<string, unknown>).filter(
      (entry): entry is [string, number] =>
        typeof entry[1] === "number" && entry[1] > 0,
    ),
  );
}

export async function saveProductCurrencyPrices(
  productId: string,
  prices: Record<string, number>,
) {
  if (Object.keys(prices).length) {
    return writeModeSetting(pricesKey(productId), "live", prices);
  }
  const db = await getDb();
  await db.delete(appMeta).where(eq(appMeta.key, pricesKey(productId)));
}

export async function copyProductCurrencyPrices(fromId: string, toId: string) {
  const prices = await getProductCurrencyPrices(fromId);
  if (Object.keys(prices).length) await saveProductCurrencyPrices(toId, prices);
}

/** Every currency this product can be converted to. */
export async function listProductConversions(
  product: Pick<Product, "id" | "storeId" | "userId" | "currency" | "environment">,
): Promise<CurrencyConversion[]> {
  if (!product.storeId) return [];
  const [rates, prices, base, store] = await Promise.all([
    getCurrencyRates(product.storeId, product.environment),
    getProductCurrencyPrices(product.id),
    findProductById(product.id),
    getStoreById(product.storeId, product.userId, product.environment),
  ]);
  if (!store) return [];
  const rateOf = (code: string) =>
    code === store.currency.toUpperCase()
      ? 1
      : rates.find((item) => item.code === code)?.rate;
  const from = product.currency.toUpperCase();
  const fromRate = rateOf(from);
  return rates
    .filter((item) => item.code !== from)
    .flatMap(({ code, rate }) => {
      // The product's own price wins; other amounts scale along with it.
      if (prices[code] && base?.price) {
        return [{ currency: code, factor: prices[code] / base.price }];
      }
      return fromRate ? [{ currency: code, factor: rate / fromRate }] : [];
    });
}
