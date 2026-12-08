import "server-only";

import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { listStoresByIds } from "./stores";
import type { PayPalMode } from "./types";

export async function loadCustomerPortalResources(
  productIds: string[],
  storeIds: string[],
  environment: PayPalMode,
) {
  const db = await getDb();
  const uniqueProductIds = [...new Set(productIds)];
  const uniqueStoreIds = [...new Set(storeIds)];
  const [productRows, storeRows] = await Promise.all([
    uniqueProductIds.length
      ? db.query.products.findMany({
          columns: {
            id: true,
            description: true,
            imageUrl: true,
            price: true,
            deliveryContent: true,
            productFiles: true,
            githubRepoOwner: true,
            githubRepoName: true,
            slug: true,
            userId: true,
            storeId: true,
            environment: true,
            transactionFeeType: true,
            transactionFeeValue: true,
            status: true,
            billingType: true,
            generateLicense: true,
            licenseSeatLimit: true,
            extraSeatsEnabled: true,
            extraSeatTiers: true,
            extraSeatLabel: true,
          },
          where: inArray(products.id, uniqueProductIds),
        })
      : Promise.resolve([]),
    listStoresByIds(uniqueStoreIds, environment),
  ]);

  return {
    productsById: new Map(productRows.map((product) => [product.id, product])),
    storesById: new Map(storeRows.map((store) => [store.id, store])),
  };
}
