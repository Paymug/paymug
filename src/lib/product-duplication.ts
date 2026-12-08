import "server-only";

import { createProduct, findProductById } from "./db";
import { copyProductPaymentMethods } from "./payment-methods";
import { uid } from "./utils";
import type { Product } from "./types";
import { copyProductCurrencyPrices } from "./currencies";

export async function duplicateProduct(
  productId: string,
  userId: string,
  name: string,
  environment: Product["environment"],
): Promise<Product | undefined> {
  const source = await findProductById(productId);
  if (
    !source ||
    source.userId !== userId ||
    source.environment !== environment
  ) return undefined;

  const id = uid();
  const now = new Date().toISOString();
  const copy = await createProduct({
    ...source,
    id,
    name,
    slug: "",
    purchaseCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  await copyProductPaymentMethods(source.id, id);
  await copyProductCurrencyPrices(source.id, id);
  return copy;
}
