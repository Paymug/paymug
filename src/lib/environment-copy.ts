import "server-only";

import { createProduct, findProductById } from "./db";
import { copyProductPaymentMethods } from "./payment-methods";
import {
  createFeatureRecord,
  findFeatureRecord,
} from "./feature-records";
import {
  createProductCategory,
  listProductCategories,
} from "./product-categories";
import { uid } from "./utils";
import type {
  CopyEnvironmentRecordsInput,
  CopyEnvironmentRecordsResult,
} from "./environment-copy.types";
import { copyProductCurrencyPrices } from "./currencies";

/** The target mode's categories with the same URLs, created when missing. */
async function matchCategoryIds(
  input: CopyEnvironmentRecordsInput,
  sourceIds: string[],
): Promise<string[]> {
  const [from, to] = await Promise.all([
    listProductCategories(
      input.userId,
      input.storeId,
      input.sourceEnvironment,
    ),
    listProductCategories(
      input.userId,
      input.storeId,
      input.targetEnvironment,
    ),
  ]);
  const targetIds: string[] = [];
  for (const category of from.filter(({ id }) => sourceIds.includes(id))) {
    const match =
      to.find(({ slug }) => slug === category.slug) ??
      (await createProductCategory(
        input.userId,
        input.storeId,
        input.targetEnvironment,
        category,
      ));
    targetIds.push(match.id);
  }
  return targetIds;
}

async function copyProductRecord(
  input: CopyEnvironmentRecordsInput,
  id: string
): Promise<boolean> {
  const source = await findProductById(id);
  if (
    !source ||
    source.userId !== input.userId ||
    source.storeId !== input.storeId ||
    source.environment !== input.sourceEnvironment
  ) {
    return false;
  }

  const copiedId = uid();
  const now = new Date().toISOString();
  const categoryIds = await matchCategoryIds(input, source.categoryIds);
  await createProduct({
    ...source,
    categoryIds,
    categoryId: categoryIds[0],
    id: copiedId,
    environment: input.targetEnvironment,
    slug: "",
    purchaseCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  await copyProductPaymentMethods(source.id, copiedId);
  await copyProductCurrencyPrices(source.id, copiedId);
  return true;
}

async function copyFeatureRecord(
  input: CopyEnvironmentRecordsInput,
  id: string
): Promise<boolean> {
  const feature =
    input.kind === "customers" || input.kind === "campaigns"
      ? input.kind
      : undefined;
  if (!feature) return false;
  const source = await findFeatureRecord(id, input.userId);
  if (
    !source ||
    source.feature !== feature ||
    source.environment !== input.sourceEnvironment ||
    (source.data.storeId && String(source.data.storeId) !== input.storeId)
  ) {
    return false;
  }

  await createFeatureRecord(input.userId, source.feature, {
    environment: input.targetEnvironment,
    title: source.title,
    subtitle: source.subtitle,
    status: source.status,
    data: {
      ...source.data,
      environment: input.targetEnvironment,
    },
  });
  return true;
}

export async function copyEnvironmentRecords(
  input: CopyEnvironmentRecordsInput
): Promise<CopyEnvironmentRecordsResult> {
  let copied = 0;
  for (const id of [...new Set(input.ids)]) {
    const didCopy =
      input.kind === "products"
        ? await copyProductRecord(input, id)
        : await copyFeatureRecord(input, id);
    if (didCopy) copied += 1;
  }
  return {
    copied,
    skipped: input.ids.length - copied,
  };
}
