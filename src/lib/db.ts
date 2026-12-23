import "server-only";
import { invoiceOrderCustomKey, isInvoiceOrder } from "./invoice-order.utils";
import { randomUUID } from "crypto";
import { and, asc, desc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  githubConnections as githubConnectionsTable,
  orders as ordersTable,
  paypalConnections as paypalTable,
  products as productsTable,
  stripeConnections as stripeTable,
  stores as storesTable,
  users as usersTable,
  productVariants as productVariantsTable,
} from "@/db/schema";
import type { CreateUserInput, UpdateProductInput } from "./db.types";
import type {
  GitHubConnection,
  Order,
  OrderMetric,
  PayPalConnection,
  Product,
  ProductSummary,
  StripeConnection,
  User,
} from "./types";
import { resolveTimeZone } from "./timezone";
import {
  parseExtraSeatTiers,
  serializeExtraSeatTiers,
} from "./extra-seats";
import { getStoredGitHubHostname } from "./github-hostname.utils";
import {
  parseProductFiles,
  serializeProductFiles,
} from "./product-files.utils";
import { getStoreBySlug, getStoreCredentialSource } from "./stores";
import { incrementProductPurchaseCount } from "./product-purchases";
import {
  productForOrder,
  seatLimitFromColumn,
  type ProductVariantRecord,
} from "./product-variants";
import {
  getProductCategoryIds,
  replaceProductCategories,
} from "./product-category-assignments";
import {
  parseProductBundles,
  parseProductOptions,
  serializeProductConfiguration,
} from "./product-configurations";
import { parseStoredCheckoutCustomData } from "./checkout-custom-data";
import {
  emitCreatedOrderWebhook,
  emitUpdatedOrderWebhook,
} from "./outbound-webhook-commerce.utils";

function errorText(err: unknown): string {
  const parts: string[] = [];
  let cur: unknown = err;
  for (let i = 0; i < 5 && cur; i++) {
    if (cur instanceof Error) {
      parts.push(cur.message);
      cur = cur.cause;
    } else {
      parts.push(String(cur));
      break;
    }
  }
  return parts.join("\n");
}

function isUniqueViolation(err: unknown): boolean {
  const msg = errorText(err).toLowerCase();
  return (
    msg.includes("unique constraint failed") ||
    msg.includes("sqlite_constraint") ||
    (msg.includes("d1_error") && msg.includes("unique"))
  );
}

function mapUniqueError(err: unknown): never {
  const msg = errorText(err);
  if (msg.includes("users.email") || msg.includes("users_email")) {
    throw new Error("Email already registered");
  }
  if (
    msg.includes("users.store_slug") ||
    msg.includes("users_store_slug") ||
    msg.includes("stores.slug") ||
    msg.includes("stores_slug")
  ) {
    throw new Error("Store slug already taken");
  }
  // Fallback when D1 omits column name in the message
  throw new Error("Email already registered");
}

function rowToUser(row: typeof usersTable.$inferSelect): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.passwordHash,
    storeName: row.storeName,
    storeSlug: row.storeSlug,
    activeStoreId:
      row.activeStoreId && row.activeStoreId !== "active_store_id"
        ? row.activeStoreId
        : row.id,
    primaryStoreId:
      row.primaryStoreId && row.primaryStoreId !== "primary_store_id"
        ? row.primaryStoreId
        : row.activeStoreId || row.id,
    environment: row.environment,
    githubOAuthHostname: getStoredGitHubHostname(row.githubOAuthHostname),
    timezone: resolveTimeZone(row.timezone),
    createdAt: row.createdAt,
  };
}

type VariantRow = typeof productVariantsTable.$inferSelect;

function parseVariantFiles(value: string | null): ProductVariantRecord["productFiles"] {
  return value === null ? null : parseProductFiles(value);
}

function rowToVariant(row: VariantRow): ProductVariantRecord {
  return {
    id: row.id,
    productId: row.productId,
    name: row.name,
    slug: row.slug,
    description: row.description,
    sort: row.sort,
    status: row.status,
    price: row.price,
    customAmountEnabled: row.customAmountEnabled,
    minPrice: row.minPrice,
    suggestedPrice: row.suggestedPrice,
    billingType: row.billingType,
    intervalUnit: row.intervalUnit,
    intervalCount: row.intervalCount,
    trialDays: row.trialDays,
    productFiles: parseVariantFiles(row.productFiles),
    generateLicense: row.generateLicense,
    licenseType: row.licenseType,
    licenseSeatLimit: seatLimitFromColumn(row.licenseSeatLimit),
    licenseUpdatePeriodUnit: row.licenseUpdatePeriodUnit,
    licenseUpdatePeriodCount: row.licenseUpdatePeriodCount,
    deliveryContent: row.deliveryContent,
    redirectUrl: row.redirectUrl,
    githubRepoOwner: row.githubRepoOwner,
    githubRepoName: row.githubRepoName,
  };
}

export async function getProductVariants(
  productIds: string[],
): Promise<Map<string, ProductVariantRecord[]>> {
  const map = new Map<string, ProductVariantRecord[]>();
  if (!productIds.length) return map;
  const db = await getDb();
  const rows = await db.query.productVariants.findMany({
    where: inArray(productVariantsTable.productId, productIds),
    orderBy: [asc(productVariantsTable.sort), asc(productVariantsTable.createdAt)],
  });
  for (const row of rows) {
    const list = map.get(row.productId) ?? [];
    list.push(rowToVariant(row));
    map.set(row.productId, list);
  }
  return map;
}

function variantSlug(name: string, fallback: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || fallback;
}

/**
 * Keeps `product_variants` in step with the price-only option list the editor
 * saves. Matching IDs keep their overrides; new IDs create variants; published
 * variants missing from the list are removed.
 */
async function syncOptionsToVariants(
  product: Pick<Product, "id" | "userId" | "storeId" | "environment">,
  options: Product["options"],
): Promise<void> {
  const db = await getDb();
  const existing = await db.query.productVariants.findMany({
    where: eq(productVariantsTable.productId, product.id),
  });
  const byId = new Map(existing.map((row) => [row.id, row]));
  const keep = new Set(options.map((option) => option.id));
  const now = new Date().toISOString();
  for (const [index, option] of options.entries()) {
    const current = byId.get(option.id);
    if (current) {
      await db
        .update(productVariantsTable)
        .set({ name: option.name, price: option.price, sort: index, updatedAt: now })
        .where(eq(productVariantsTable.id, option.id));
    } else {
      await db.insert(productVariantsTable).values({
        id: option.id,
        productId: product.id,
        userId: product.userId,
        storeId: product.storeId,
        environment: product.environment,
        name: option.name,
        slug: variantSlug(option.name, `option-${index}`),
        sort: index,
        status: "published",
        price: option.price,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  for (const row of existing) {
    if (row.status === "published" && !keep.has(row.id)) {
      await db
        .delete(productVariantsTable)
        .where(eq(productVariantsTable.id, row.id));
    }
  }
}

function rowToProduct(
  row: typeof productsTable.$inferSelect,
  categoryIds?: string[],
  variants?: ProductVariantRecord[],
): Product {
  const resolvedCategoryIds = categoryIds || [];
  const publishedVariants = (variants ?? []).filter(
    (variant) => variant.status === "published",
  );
  return {
    id: row.id,
    userId: row.userId,
    storeId: row.storeId || row.userId,
    categoryId: row.categoryId ?? undefined,
    categoryIds: resolvedCategoryIds,
    purchaseCount: row.purchaseCount,
    // Variants are the source of truth; `options` mirrors them for older code.
    options: publishedVariants.length
      ? publishedVariants.map((variant) => ({
          id: variant.id,
          name: variant.name,
          price: variant.price,
        }))
      : parseProductOptions(row.options),
    variants: variants ?? [],
    bundles: parseProductBundles(row.bundles),
    environment: row.environment,
    name: row.name,
    slug: row.slug,
    description: row.description,
    price: row.price,
    transactionFeeType: row.transactionFeeType,
    transactionFeeValue: row.transactionFeeValue,
    currency: row.currency,
    status: row.status,
    hideFromStorefront: row.hideFromStorefront,
    imageUrl: row.imageUrl ?? undefined,
    deliveryContent: row.deliveryContent ?? undefined,
    redirectUrl: row.redirectUrl ?? undefined,
    autoRedirect: row.autoRedirect,
    productFiles: parseProductFiles(row.productFiles),
    generateLicense: row.generateLicense,
    licenseType: row.licenseType === "perpetual" ? "perpetual" : "standard",
    licenseUpdatePeriodUnit:
      row.licenseUpdatePeriodUnit === "day" ||
      row.licenseUpdatePeriodUnit === "week" ||
      row.licenseUpdatePeriodUnit === "month" ||
      row.licenseUpdatePeriodUnit === "year"
        ? row.licenseUpdatePeriodUnit
        : null,
    licenseUpdatePeriodCount: Math.max(1, row.licenseUpdatePeriodCount || 1),
    licenseSeatLimit:
      row.licenseSeatLimit === null
        ? null
        : Math.max(1, row.licenseSeatLimit || 1),
    licenseSingleDevice: row.licenseSingleDevice,
    extraSeatsEnabled: row.extraSeatsEnabled,
    extraSeatTiers: parseExtraSeatTiers(row.extraSeatTiers),
    extraSeatLabel: row.extraSeatLabel,
    billingType: row.billingType === "subscription" ? "subscription" : "one_time",
    customAmountEnabled: row.customAmountEnabled,
    allowNote: row.allowNote,
    notePlaceholder: row.notePlaceholder ?? null,
    intervalUnit:
      row.intervalUnit === "week" ||
      row.intervalUnit === "month" ||
      row.intervalUnit === "year"
        ? row.intervalUnit
        : null,
    intervalCount: Math.max(1, row.intervalCount || 1),
    trialDays: Math.max(0, row.trialDays || 0),
    githubRepoOwner: row.githubRepoOwner ?? undefined,
    githubRepoName: row.githubRepoName ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToOrder(row: typeof ordersTable.$inferSelect): Order {
  return {
    id: row.id,
    userId: row.userId,
    storeId: row.storeId || row.userId,
    productId: row.productId,
    productName: row.productName,
    productDescription: row.productDescription ?? undefined,
    productPrice: row.productPrice ?? undefined,
    deliveryContent: row.deliveryContent ?? undefined,
    productFiles: parseProductFiles(row.productFiles),
    githubRepoOwner: row.githubRepoOwner ?? undefined,
    githubRepoName: row.githubRepoName ?? undefined,
    amount: row.amount,
    currency: row.currency,
    chargeAmount: row.chargeAmount ?? undefined,
    chargeCurrency: row.chargeCurrency ?? undefined,
    status: row.status,
    customerEmail: row.customerEmail,
    customerName: row.customerName ?? undefined,
    custom: parseStoredCheckoutCustomData(row.custom),
    discountCode: row.discountCode ?? undefined,
    discountAmount: row.discountAmount,
    transactionFeeAmount: row.transactionFeeAmount,
    affiliateId: row.affiliateId ?? undefined,
    environment: row.environment,
    paypalOrderId: row.paypalOrderId ?? undefined,
    paypalCaptureId: row.paypalCaptureId ?? undefined,
    stripeCheckoutSessionId: row.stripeCheckoutSessionId ?? undefined,
    stripePaymentIntentId: row.stripePaymentIntentId ?? undefined,
    gateway: row.gateway,
    providerPaymentId: row.providerPaymentId ?? undefined,
    variantId: row.variantId ?? undefined,
    variantName: row.variantName ?? undefined,
    createdAt: row.createdAt,
    paidAt: row.paidAt ?? undefined,
    paymentFailureDetails: row.paymentFailureDetails ?? undefined,
    githubUsername: row.githubUsername ?? undefined,
    githubAccessStatus: row.githubAccessStatus,
    githubAccessManaged: row.githubAccessManaged,
    githubInvitationId: row.githubInvitationId || undefined,
    githubAccessError: row.githubAccessError || undefined,
    githubAccessGrantedAt: row.githubAccessGrantedAt || undefined,
    githubAccessRevokedAt: row.githubAccessRevokedAt || undefined,
  };
}

function rowToPayPal(row: typeof paypalTable.$inferSelect): PayPalConnection {
  return {
    userId: row.userId,
    clientId: row.clientId,
    clientSecretEncrypted: row.clientSecretEncrypted,
    mode: row.mode,
    merchantEmail: row.merchantEmail ?? undefined,
    webhookId: row.webhookId ?? undefined,
    webhookUrl: row.webhookUrl ?? undefined,
    webhookStatus: row.webhookStatus,
    webhookError: row.webhookError ?? undefined,
    connectedAt: row.connectedAt,
  };
}

function rowToStripe(row: typeof stripeTable.$inferSelect): StripeConnection {
  return {
    userId: row.userId,
    secretKeyEncrypted: row.secretKeyEncrypted,
    webhookSecretEncrypted: row.webhookSecretEncrypted ?? undefined,
    accountId: row.accountId,
    mode: row.mode,
    connectedAt: row.connectedAt,
  };
}

// ── Users ──────────────────────────────────────────────────────────────────

export async function createUser(user: CreateUserInput): Promise<User> {
  const db = await getDb();
  const email = user.email.toLowerCase();
  const storeId = user.activeStoreId || user.id;

  const existingAccount = await db.query.users.findFirst({
    columns: { id: true, email: true },
  });
  if (existingAccount) {
    if (existingAccount.email === email) {
      throw new Error("Email already registered");
    }
    throw new Error("This installation already has an account");
  }

  const existingSlug = await db.query.stores.findFirst({
    where: eq(storesTable.slug, user.storeSlug),
  });
  if (existingSlug) throw new Error("Store slug already taken");

  try {
    await db.insert(usersTable).values({
      id: user.id,
      email,
      name: user.name,
      passwordHash: user.passwordHash,
      storeName: user.storeName,
      storeSlug: user.storeSlug,
      environment: user.environment,
      activeStoreId: storeId,
      primaryStoreId: storeId,
      githubOAuthHostname: user.githubOAuthHostname ?? null,
      timezone: resolveTimeZone(user.timezone),
      createdAt: user.createdAt,
    });
    await db.insert(storesTable).values({
      id: storeId,
      userId: user.id,
      name: user.storeName,
      slug: user.storeSlug,
      coverImageUrl: user.storeCoverImageUrl ?? null,
      emailFrom: null,
      emailReplyTo: null,
      paymentCredentialSourceStoreId: storeId,
      githubCredentialSourceStoreId: storeId,
      createdAt: user.createdAt,
      updatedAt: user.createdAt,
    });
  } catch (err) {
    if (isUniqueViolation(err)) mapUniqueError(err);
    throw err;
  }
  return {
    ...user,
    email,
    activeStoreId: storeId,
    primaryStoreId: storeId,
    timezone: resolveTimeZone(user.timezone),
  };
}

export async function findUserByEmail(email: string): Promise<User | undefined> {
  const db = await getDb();
  const row = await db.query.users.findFirst({
    where: eq(usersTable.email, email.toLowerCase()),
  });
  return row ? rowToUser(row) : undefined;
}

export async function findUserById(id: string): Promise<User | undefined> {
  const db = await getDb();
  const row = await db.query.users.findFirst({
    where: eq(usersTable.id, id),
  });
  return row ? rowToUser(row) : undefined;
}

export async function listUsers(): Promise<User[]> {
  const db = await getDb();
  const rows = await db.query.users.findMany({
    orderBy: [asc(usersTable.createdAt)],
  });
  return rows.map(rowToUser);
}

export async function findUserByStoreSlug(
  slug: string,
  mode: "sandbox" | "live",
): Promise<User | undefined> {
  const store = await getStoreBySlug(slug, mode, { includeInactive: true });
  if (!store) return undefined;
  const db = await getDb();
  const row = await db.query.users.findFirst({
    where: eq(usersTable.id, store.userId),
  });
  return row
    ? {
        ...rowToUser(row),
        activeStoreId: store.id,
        storeName: store.name,
        storeSlug: store.slug,
        storeCoverImageUrl: store.coverImageUrl,
      }
    : undefined;
}

export async function updateUser(
  id: string,
  patch: Partial<
    Pick<User, "name" | "storeName" | "storeSlug" | "environment" | "timezone">
  >
): Promise<User | undefined> {
  const db = await getDb();
  try {
    await db.update(usersTable).set(patch).where(eq(usersTable.id, id));
  } catch (err) {
    if (isUniqueViolation(err)) mapUniqueError(err);
    throw err;
  }
  return findUserById(id);
}

export async function updateGitHubOAuthHostname(
  userId: string,
  hostname: string
): Promise<void> {
  const db = await getDb();
  await db
    .update(usersTable)
    .set({ githubOAuthHostname: hostname })
    .where(eq(usersTable.id, userId));
}

export async function getGitHubOAuthHostname(
  userId: string
): Promise<string | undefined> {
  const db = await getDb();
  const row = await db.query.users.findFirst({
    columns: { githubOAuthHostname: true },
    where: eq(usersTable.id, userId),
  });
  return getStoredGitHubHostname(row?.githubOAuthHostname);
}

// ── Products ───────────────────────────────────────────────────────────────

/** The product as it was sold on `order`: the ordered variant applied. */
export async function findProductForOrder(
  order: Pick<Order, "productId" | "variantId" | "custom">,
): Promise<Product | undefined> {
  // Paying an invoice delivers nothing.
  if (order.custom[invoiceOrderCustomKey]) return undefined;
  const product = await findProductById(order.productId);
  return product ? productForOrder(product, order) : undefined;
}

export async function listProductsByUser(
  userId: string,
  storeId?: string,
  environment?: Product["environment"]
): Promise<Product[]> {
  const db = await getDb();
  const rows = await db.query.products.findMany({
    where: and(
      eq(productsTable.userId, userId),
      ...(storeId ? [eq(productsTable.storeId, storeId)] : []),
      ...(environment ? [eq(productsTable.environment, environment)] : [])
    ),
    orderBy: [desc(productsTable.createdAt)],
  });
  const categoryIds = await getProductCategoryIds(rows.map((row) => row.id));
  const variants = await getProductVariants(rows.map((row) => row.id));
  return rows.map((row) =>
    rowToProduct(row, categoryIds.get(row.id), variants.get(row.id)),
  );
}

/** Lean product rows (no category lookup, no heavy columns). */
export async function listProductSummariesByUser(
  userId: string,
  storeId?: string,
  environment?: Product["environment"]
): Promise<ProductSummary[]> {
  const db = await getDb();
  return db
    .select({
      id: productsTable.id,
      name: productsTable.name,
      slug: productsTable.slug,
      status: productsTable.status,
    })
    .from(productsTable)
    .where(
      and(
        eq(productsTable.userId, userId),
        ...(storeId ? [eq(productsTable.storeId, storeId)] : []),
        ...(environment ? [eq(productsTable.environment, environment)] : [])
      )
    )
    .orderBy(desc(productsTable.createdAt));
}

export async function findProductById(id: string): Promise<Product | undefined> {
  const db = await getDb();
  const row = await db.query.products.findFirst({
    where: eq(productsTable.id, id),
  });
  if (!row) return undefined;
  const categoryIds = await getProductCategoryIds([row.id]);
  const variants = await getProductVariants([row.id]);
  return rowToProduct(row, categoryIds.get(row.id), variants.get(row.id));
}

export async function findProductBySlug(
  slug: string,
): Promise<Product | undefined> {
  const db = await getDb();
  const row = await db.query.products.findFirst({
    where: eq(productsTable.slug, slug),
  });
  if (!row) return undefined;
  const categoryIds = await getProductCategoryIds([row.id]);
  const variants = await getProductVariants([row.id]);
  return rowToProduct(row, categoryIds.get(row.id), variants.get(row.id));
}

export async function findProductByPublicIdentifier(
  identifier: string,
  preferredMode: Product["environment"],
): Promise<Product | undefined> {
  const db = await getDb();
  const rows = await db.query.products.findMany({
    where: or(
      eq(productsTable.id, identifier),
      eq(productsTable.slug, identifier),
    ),
    // One match per mode and store is enough to pick from.
    limit: 20,
  });
  const row =
    rows.find((candidate) => candidate.id === identifier) ||
    rows.find((candidate) => candidate.environment === preferredMode) ||
    rows[0];
  if (!row) return undefined;
  const categoryIds = await getProductCategoryIds([row.id]);
  const variants = await getProductVariants([row.id]);
  return rowToProduct(row, categoryIds.get(row.id), variants.get(row.id));
}

export async function findPublishedProduct(
  userId: string,
  slug: string
): Promise<Product | undefined> {
  const db = await getDb();
  const row = await db.query.products.findFirst({
    where: and(
      eq(productsTable.userId, userId),
      eq(productsTable.slug, slug),
      eq(productsTable.status, "published")
    ),
  });
  if (!row) return undefined;
  const categoryIds = await getProductCategoryIds([row.id]);
  const variants = await getProductVariants([row.id]);
  return rowToProduct(row, categoryIds.get(row.id), variants.get(row.id));
}

export async function createProduct(input: Product): Promise<Product> {
  const db = await getDb();
  // Duplicated products reuse option IDs, but variant IDs are global.
  const optionIds = input.options.map((option) => option.id);
  const takenIds = optionIds.length
    ? new Set(
        (
          await db
            .select({ id: productVariantsTable.id })
            .from(productVariantsTable)
            .where(inArray(productVariantsTable.id, optionIds))
        ).map((row) => row.id),
      )
    : new Set<string>();
  const product: Product = takenIds.size
    ? {
        ...input,
        options: input.options.map((option) =>
          takenIds.has(option.id) ? { ...option, id: randomUUID() } : option,
        ),
      }
    : input;
  await db.insert(productsTable).values({
    id: product.id,
    userId: product.userId,
    storeId: product.storeId,
    categoryId: product.categoryIds[0] ?? product.categoryId ?? null,
    purchaseCount: product.purchaseCount,
    options: serializeProductConfiguration(product.options),
    bundles: serializeProductConfiguration(product.bundles),
    environment: product.environment,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: product.price,
    transactionFeeType: product.transactionFeeType,
    transactionFeeValue: product.transactionFeeValue,
    currency: product.currency,
    status: product.status,
    hideFromStorefront: product.hideFromStorefront,
    imageUrl: product.imageUrl ?? null,
    deliveryContent: product.deliveryContent ?? null,
    redirectUrl: product.redirectUrl ?? null,
    autoRedirect: product.autoRedirect,
    productFiles: serializeProductFiles(product.productFiles),
    generateLicense: product.generateLicense,
    licenseType: product.licenseType || "standard",
    licenseUpdatePeriodUnit:
      product.licenseType === "perpetual"
        ? product.licenseUpdatePeriodUnit || "year"
        : null,
    licenseUpdatePeriodCount: Math.max(1, product.licenseUpdatePeriodCount || 1),
    licenseSeatLimit:
      product.licenseSeatLimit === null
        ? null
        : Math.max(1, product.licenseSeatLimit || 1),
    licenseSingleDevice: product.licenseSingleDevice ?? false,
    extraSeatsEnabled: product.extraSeatsEnabled ?? false,
    extraSeatTiers: serializeExtraSeatTiers(product.extraSeatTiers),
    extraSeatLabel: product.extraSeatLabel?.trim() ?? "",
    billingType: product.billingType || "one_time",
    customAmountEnabled:
      product.billingType === "one_time" && product.customAmountEnabled,
    allowNote: product.allowNote ?? false,
    notePlaceholder: product.notePlaceholder ?? null,
    intervalUnit:
      product.billingType === "subscription"
        ? product.intervalUnit || "month"
        : null,
    intervalCount: Math.max(1, product.intervalCount || 1),
    trialDays: Math.max(0, product.trialDays || 0),
    githubRepoOwner: product.githubRepoOwner ?? null,
    githubRepoName: product.githubRepoName ?? null,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  });
  await replaceProductCategories(product.id, product.categoryIds);
  if (product.options.length) {
    await syncOptionsToVariants(product, product.options);
  }
  return product;
}

export async function updateProduct(
  id: string,
  userId: string,
  patch: UpdateProductInput
): Promise<Product | undefined> {
  const db = await getDb();
  const existing = await db.query.products.findFirst({
    where: and(eq(productsTable.id, id), eq(productsTable.userId, userId)),
  });
  if (!existing) return undefined;

  await db
    .update(productsTable)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.slug !== undefined ? { slug: patch.slug } : {}),
      ...(patch.categoryId !== undefined
        ? { categoryId: patch.categoryId || null }
        : {}),
      ...(patch.categoryIds !== undefined
        ? { categoryId: patch.categoryIds[0] || null }
        : {}),
      ...(patch.purchaseCount !== undefined
        ? { purchaseCount: Math.max(0, patch.purchaseCount) }
        : {}),
      ...(patch.options !== undefined
        ? { options: serializeProductConfiguration(patch.options) }
        : {}),
      ...(patch.bundles !== undefined
        ? { bundles: serializeProductConfiguration(patch.bundles) }
        : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.price !== undefined ? { price: patch.price } : {}),
      ...(patch.transactionFeeType !== undefined
        ? { transactionFeeType: patch.transactionFeeType }
        : {}),
      ...(patch.transactionFeeValue !== undefined
        ? { transactionFeeValue: patch.transactionFeeValue }
        : {}),
      ...(patch.currency !== undefined ? { currency: patch.currency } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.hideFromStorefront !== undefined
        ? { hideFromStorefront: patch.hideFromStorefront }
        : {}),
      ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl ?? null } : {}),
      ...(patch.deliveryContent !== undefined
        ? { deliveryContent: patch.deliveryContent ?? null }
        : {}),
      ...(patch.autoRedirect !== undefined
        ? { autoRedirect: patch.autoRedirect }
        : {}),
      ...(patch.redirectUrl !== undefined
        ? { redirectUrl: patch.redirectUrl ?? null }
        : {}),
      ...(patch.productFiles !== undefined
        ? { productFiles: serializeProductFiles(patch.productFiles) }
        : {}),
      ...(patch.generateLicense !== undefined
        ? { generateLicense: patch.generateLicense }
        : {}),
      ...(patch.licenseType !== undefined
        ? { licenseType: patch.licenseType }
        : {}),
      ...(patch.licenseUpdatePeriodUnit !== undefined
        ? { licenseUpdatePeriodUnit: patch.licenseUpdatePeriodUnit ?? null }
        : {}),
      ...(patch.licenseUpdatePeriodCount !== undefined
        ? { licenseUpdatePeriodCount: Math.max(1, patch.licenseUpdatePeriodCount) }
        : {}),
      ...(patch.licenseSeatLimit !== undefined
        ? {
            licenseSeatLimit:
              patch.licenseSeatLimit === null
                ? null
                : Math.max(1, patch.licenseSeatLimit),
          }
        : {}),
      ...(patch.licenseSingleDevice !== undefined
        ? { licenseSingleDevice: patch.licenseSingleDevice }
        : {}),
      ...(patch.extraSeatsEnabled !== undefined
        ? { extraSeatsEnabled: patch.extraSeatsEnabled }
        : {}),
      ...(patch.extraSeatLabel !== undefined
        ? { extraSeatLabel: patch.extraSeatLabel.trim() }
        : {}),
      ...(patch.extraSeatTiers !== undefined
        ? { extraSeatTiers: serializeExtraSeatTiers(patch.extraSeatTiers) }
        : {}),
      ...(patch.billingType !== undefined
        ? { billingType: patch.billingType }
        : {}),
      ...(patch.customAmountEnabled !== undefined
        ? { customAmountEnabled: patch.customAmountEnabled }
        : {}),
      ...(patch.allowNote !== undefined ? { allowNote: patch.allowNote } : {}),
      ...(patch.notePlaceholder !== undefined
        ? { notePlaceholder: patch.notePlaceholder }
        : {}),
      ...(patch.intervalUnit !== undefined
        ? { intervalUnit: patch.intervalUnit ?? null }
        : {}),
      ...(patch.intervalCount !== undefined
        ? { intervalCount: Math.max(1, patch.intervalCount) }
        : {}),
      ...(patch.trialDays !== undefined
        ? { trialDays: Math.max(0, patch.trialDays) }
        : {}),
      ...(patch.githubRepoOwner !== undefined
        ? { githubRepoOwner: patch.githubRepoOwner ?? null }
        : {}),
      ...(patch.githubRepoName !== undefined
        ? { githubRepoName: patch.githubRepoName ?? null }
        : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(and(eq(productsTable.id, id), eq(productsTable.userId, userId)));

  if (patch.categoryIds !== undefined) {
    await replaceProductCategories(id, patch.categoryIds);
  }

  if (patch.options !== undefined) {
    await syncOptionsToVariants(
      {
        id,
        userId,
        storeId: existing.storeId ?? userId,
        environment: existing.environment,
      },
      patch.options,
    );
  }
  return findProductById(id);
}

export async function deleteProduct(id: string, userId: string): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .delete(productsTable)
    .where(and(eq(productsTable.id, id), eq(productsTable.userId, userId)))
    .returning({ id: productsTable.id });
  return result.length > 0;
}

export async function clearGitHubProductDeliveries(
  userId: string,
  environment: "sandbox" | "live",
): Promise<void> {
  const db = await getDb();
  await db
    .update(productsTable)
    .set({
      githubRepoOwner: null,
      githubRepoName: null,
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(productsTable.userId, userId),
        eq(productsTable.environment, environment),
      ),
    );
}

// ── Orders ─────────────────────────────────────────────────────────────────

export async function listOrdersByUser(
  userId: string,
  storeId?: string,
  environment?: Order["environment"]
): Promise<Order[]> {
  const db = await getDb();
  const rows = await db.query.orders.findMany({
    where: and(
      eq(ordersTable.userId, userId),
      ...(storeId ? [eq(ordersTable.storeId, storeId)] : []),
      ...(environment ? [eq(ordersTable.environment, environment)] : [])
    ),
    orderBy: [desc(ordersTable.createdAt)],
  });
  return rows.map(rowToOrder);
}

/**
 * Lean order rows for dashboard metrics. Skips heavy columns (delivery
 * content, files, custom data, GitHub state) and optionally bounds the
 * result to orders whose `paidAt || createdAt` falls within [from, to]
 * (UTC `YYYY-MM-DD`, inclusive). Callers should pad the range by a day to
 * absorb timezone shifts.
 */
export async function listOrderMetricsByUser(
  userId: string,
  storeId?: string,
  environment?: Order["environment"],
  range?: { from?: string; to?: string }
): Promise<OrderMetric[]> {
  const db = await getDb();
  const effectiveDate = sql`coalesce(${ordersTable.paidAt}, ${ordersTable.createdAt})`;
  const rows = await db
    .select({
      id: ordersTable.id,
      productId: ordersTable.productId,
      amount: ordersTable.amount,
      currency: ordersTable.currency,
      status: ordersTable.status,
      customerEmail: ordersTable.customerEmail,
      transactionFeeAmount: ordersTable.transactionFeeAmount,
      affiliateId: ordersTable.affiliateId,
      environment: ordersTable.environment,
      createdAt: ordersTable.createdAt,
      paidAt: ordersTable.paidAt,
      variantId: ordersTable.variantId,
      variantName: ordersTable.variantName,
    })
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.userId, userId),
        ...(storeId ? [eq(ordersTable.storeId, storeId)] : []),
        ...(environment ? [eq(ordersTable.environment, environment)] : []),
        // createdAt <= paidAt, so this upper bound is index-friendly and safe.
        ...(range?.to
          ? [lte(ordersTable.createdAt, `${range.to}T23:59:59.999Z`)]
          : []),
        ...(range?.from
          ? [sql`${effectiveDate} >= ${`${range.from}T00:00:00.000Z`}`]
          : []),
        ...(range?.to
          ? [sql`${effectiveDate} <= ${`${range.to}T23:59:59.999Z`}`]
          : [])
      )
    )
    .orderBy(desc(ordersTable.createdAt));
  return rows.map((row) => ({
    ...row,
    affiliateId: row.affiliateId ?? undefined,
    paidAt: row.paidAt ?? undefined,
    variantId: row.variantId ?? undefined,
    variantName: row.variantName ?? undefined,
  }));
}

/** Most recent orders, limited in SQL. */
export async function listRecentOrdersByUser(
  userId: string,
  storeId: string | undefined,
  environment: Order["environment"] | undefined,
  limit: number
): Promise<Order[]> {
  const db = await getDb();
  const rows = await db.query.orders.findMany({
    where: and(
      eq(ordersTable.userId, userId),
      ...(storeId ? [eq(ordersTable.storeId, storeId)] : []),
      ...(environment ? [eq(ordersTable.environment, environment)] : [])
    ),
    orderBy: [desc(ordersTable.createdAt)],
    limit,
  });
  return rows.map(rowToOrder);
}

/** Whether any paid order exists for the scope (single indexed lookup). */
export async function hasPaidOrder(
  userId: string,
  storeId: string | undefined,
  environment: Order["environment"]
): Promise<boolean> {
  const db = await getDb();
  const row = await db
    .select({ id: ordersTable.id })
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.userId, userId),
        ...(storeId ? [eq(ordersTable.storeId, storeId)] : []),
        eq(ordersTable.environment, environment),
        eq(ordersTable.status, "paid")
      )
    )
    .limit(1);
  return row.length > 0;
}

/** Earliest order `createdAt` (UTC ISO) for the scope, if any. */
export async function getEarliestOrderDate(
  userId: string,
  storeId?: string,
  environment?: Order["environment"]
): Promise<string | undefined> {
  const db = await getDb();
  const [row] = await db
    .select({
      earliest: sql<string | null>`min(${ordersTable.createdAt})`,
    })
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.userId, userId),
        ...(storeId ? [eq(ordersTable.storeId, storeId)] : []),
        ...(environment ? [eq(ordersTable.environment, environment)] : [])
      )
    );
  return row?.earliest ?? undefined;
}

export async function findOrderById(id: string): Promise<Order | undefined> {
  const db = await getDb();
  const row = await db.query.orders.findFirst({
    where: eq(ordersTable.id, id),
  });
  return row ? rowToOrder(row) : undefined;
}

export async function findOrderByPaypalOrderId(
  paypalOrderId: string,
  environment?: Order["environment"]
): Promise<Order | undefined> {
  const db = await getDb();
  const row = await db.query.orders.findFirst({
    where: and(
      eq(ordersTable.paypalOrderId, paypalOrderId),
      ...(environment ? [eq(ordersTable.environment, environment)] : [])
    ),
  });
  return row ? rowToOrder(row) : undefined;
}

export async function createOrder(order: Order): Promise<Order> {
  const db = await getDb();
  await db.insert(ordersTable).values({
    id: order.id,
    userId: order.userId,
    storeId: order.storeId,
    productId: order.productId,
    productName: order.productName,
    productDescription: order.productDescription ?? null,
    productPrice: order.productPrice ?? null,
    deliveryContent: order.deliveryContent ?? null,
    productFiles: serializeProductFiles(order.productFiles),
    githubRepoOwner: order.githubRepoOwner ?? null,
    githubRepoName: order.githubRepoName ?? null,
    amount: order.amount,
    currency: order.currency,
    chargeAmount: order.chargeAmount ?? null,
    chargeCurrency: order.chargeCurrency ?? null,
    status: order.status,
    customerEmail: order.customerEmail,
    customerName: order.customerName ?? null,
    custom: JSON.stringify(order.custom),
    discountCode: order.discountCode ?? null,
    discountAmount: order.discountAmount,
    transactionFeeAmount: order.transactionFeeAmount,
    affiliateId: order.affiliateId ?? null,
    environment: order.environment,
    paypalOrderId: order.paypalOrderId ?? null,
    paypalCaptureId: order.paypalCaptureId ?? null,
    stripeCheckoutSessionId: order.stripeCheckoutSessionId ?? null,
    stripePaymentIntentId: order.stripePaymentIntentId ?? null,
    gateway: order.gateway,
    providerPaymentId: order.providerPaymentId ?? null,
    variantId: order.variantId ?? null,
    variantName: order.variantName ?? null,
    createdAt: order.createdAt,
    paidAt: order.paidAt ?? null,
    paymentFailureDetails: order.paymentFailureDetails ?? null,
    githubUsername: order.githubUsername ?? null,
    githubAccessStatus: order.githubAccessStatus,
    githubAccessManaged: order.githubAccessManaged,
    githubInvitationId: order.githubInvitationId ?? null,
    githubAccessError: order.githubAccessError ?? null,
    githubAccessGrantedAt: order.githubAccessGrantedAt ?? null,
    githubAccessRevokedAt: order.githubAccessRevokedAt ?? null,
  });
  if (order.status === "paid") {
    await incrementProductPurchaseCount(order.productId);
  }
  await emitCreatedOrderWebhook(order);
  return order;
}

export async function updateOrder(
  id: string,
  patch: Partial<Omit<Order, "id" | "userId" | "productId" | "createdAt">>
): Promise<Order | undefined> {
  const db = await getDb();
  const previous = await findOrderById(id);
  await db
    .update(ordersTable)
    .set({
      ...(patch.productName !== undefined ? { productName: patch.productName } : {}),
      ...(patch.amount !== undefined ? { amount: patch.amount } : {}),
      ...(patch.currency !== undefined ? { currency: patch.currency } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.customerEmail !== undefined ? { customerEmail: patch.customerEmail } : {}),
      ...(patch.customerName !== undefined ? { customerName: patch.customerName ?? null } : {}),
      ...(patch.custom !== undefined
        ? { custom: JSON.stringify(patch.custom) }
        : {}),
      ...(patch.discountCode !== undefined
        ? { discountCode: patch.discountCode ?? null }
        : {}),
      ...(patch.discountAmount !== undefined
        ? { discountAmount: patch.discountAmount }
        : {}),
      ...(patch.transactionFeeAmount !== undefined
        ? { transactionFeeAmount: patch.transactionFeeAmount }
        : {}),
      ...(patch.affiliateId !== undefined
        ? { affiliateId: patch.affiliateId ?? null }
        : {}),
      ...(patch.environment !== undefined
        ? { environment: patch.environment }
        : {}),
      ...(patch.paypalOrderId !== undefined
        ? { paypalOrderId: patch.paypalOrderId ?? null }
        : {}),
      ...(patch.paypalCaptureId !== undefined
        ? { paypalCaptureId: patch.paypalCaptureId ?? null }
        : {}),
      ...(patch.stripeCheckoutSessionId !== undefined
        ? { stripeCheckoutSessionId: patch.stripeCheckoutSessionId ?? null }
        : {}),
      ...(patch.stripePaymentIntentId !== undefined
        ? { stripePaymentIntentId: patch.stripePaymentIntentId ?? null }
        : {}),
      ...(patch.gateway !== undefined ? { gateway: patch.gateway } : {}),
      ...(patch.providerPaymentId !== undefined
        ? { providerPaymentId: patch.providerPaymentId ?? null }
        : {}),
      ...(patch.paidAt !== undefined ? { paidAt: patch.paidAt ?? null } : {}),
      ...(patch.paymentFailureDetails !== undefined
        ? { paymentFailureDetails: patch.paymentFailureDetails ?? null }
        : {}),
      ...(patch.githubUsername !== undefined
        ? { githubUsername: patch.githubUsername ?? null }
        : {}),
      ...(patch.githubAccessStatus !== undefined
        ? { githubAccessStatus: patch.githubAccessStatus }
        : {}),
      ...(patch.githubAccessManaged !== undefined
        ? { githubAccessManaged: patch.githubAccessManaged }
        : {}),
      ...(patch.githubInvitationId !== undefined
        ? { githubInvitationId: patch.githubInvitationId ?? null }
        : {}),
      ...(patch.githubAccessError !== undefined
        ? { githubAccessError: patch.githubAccessError ?? null }
        : {}),
      ...(patch.githubAccessGrantedAt !== undefined
        ? { githubAccessGrantedAt: patch.githubAccessGrantedAt ?? null }
        : {}),
      ...(patch.githubAccessRevokedAt !== undefined
        ? { githubAccessRevokedAt: patch.githubAccessRevokedAt ?? null }
        : {}),
    })
    .where(eq(ordersTable.id, id));
  if (previous && !previous.paidAt && patch.status === "paid") {
    if (!isInvoiceOrder(previous)) {
      await incrementProductPurchaseCount(previous.productId);
    }
  }
  const updated = await findOrderById(id);
  if (updated?.status === "paid" && patch.status === "paid") {
    // Loaded here: the invoice code reads from this file too.
    const { markInvoicePaidByOrder } = await import("./invoice-payment-status");
    await markInvoicePaidByOrder(updated);
  }
  await emitUpdatedOrderWebhook(previous, updated);
  return updated;
}

// ── GitHub connections ────────────────────────────────────────────────────

export async function getGitHubConnection(
  userId: string,
  environment: "sandbox" | "live",
  storeId?: string
): Promise<GitHubConnection | undefined> {
  if (
    storeId &&
    !(await getStoreCredentialSource(userId, storeId, "github"))
  ) {
    return undefined;
  }
  const db = await getDb();
  const row = await db.query.githubConnections.findFirst({
    where: and(
      eq(githubConnectionsTable.userId, userId),
      eq(githubConnectionsTable.environment, environment),
    ),
  });
  return row || undefined;
}

export async function upsertGitHubConnection(
  connection: GitHubConnection
): Promise<GitHubConnection> {
  const db = await getDb();
  await db
    .insert(githubConnectionsTable)
    .values(connection)
    .onConflictDoUpdate({
      target: [
        githubConnectionsTable.userId,
        githubConnectionsTable.environment,
      ],
      set: {
        githubUserId: connection.githubUserId,
        login: connection.login,
        accessTokenEncrypted: connection.accessTokenEncrypted,
        scopes: connection.scopes,
        connectedAt: connection.connectedAt,
      },
    });
  return connection;
}

export async function deleteGitHubConnection(
  userId: string,
  environment: "sandbox" | "live",
): Promise<void> {
  const db = await getDb();
  await db
    .delete(githubConnectionsTable)
    .where(
      and(
        eq(githubConnectionsTable.userId, userId),
        eq(githubConnectionsTable.environment, environment),
      ),
    );
}

export async function findOrderByPaypalCaptureId(
  paypalCaptureId: string,
  environment?: Order["environment"]
): Promise<Order | undefined> {
  const db = await getDb();
  const row = await db.query.orders.findFirst({
    where: and(
      eq(ordersTable.paypalCaptureId, paypalCaptureId),
      ...(environment ? [eq(ordersTable.environment, environment)] : [])
    ),
  });
  return row ? rowToOrder(row) : undefined;
}

// ── PayPal connections ─────────────────────────────────────────────────────

export async function getPayPalConnection(
  userId: string,
  mode?: PayPalConnection["mode"],
  storeId?: string
): Promise<PayPalConnection | undefined> {
  if (
    storeId &&
    !(await getStoreCredentialSource(userId, storeId, "payment"))
  ) {
    return undefined;
  }
  const db = await getDb();
  const selectedMode =
    mode ??
    (
      await db.query.users.findFirst({
        columns: { environment: true },
        where: eq(usersTable.id, userId),
      })
    )?.environment ??
    "sandbox";
  const row = await db.query.paypalConnections.findFirst({
    where: and(
      eq(paypalTable.userId, userId),
      eq(paypalTable.mode, selectedMode)
    ),
  });
  return row ? rowToPayPal(row) : undefined;
}

export async function upsertPayPalConnection(
  conn: PayPalConnection
): Promise<PayPalConnection> {
  const db = await getDb();
  await db
    .insert(paypalTable)
    .values({
      userId: conn.userId,
      clientId: conn.clientId,
      clientSecretEncrypted: conn.clientSecretEncrypted,
      mode: conn.mode,
      merchantEmail: conn.merchantEmail ?? null,
      webhookId: conn.webhookId ?? null,
      webhookUrl: conn.webhookUrl ?? null,
      webhookStatus: conn.webhookStatus,
      webhookError: conn.webhookError ?? null,
      connectedAt: conn.connectedAt,
    })
    .onConflictDoUpdate({
      target: [paypalTable.userId, paypalTable.mode],
      set: {
        clientId: conn.clientId,
        clientSecretEncrypted: conn.clientSecretEncrypted,
        mode: conn.mode,
        merchantEmail: conn.merchantEmail ?? null,
        webhookId: conn.webhookId ?? null,
        webhookUrl: conn.webhookUrl ?? null,
        webhookStatus: conn.webhookStatus,
        webhookError: conn.webhookError ?? null,
        connectedAt: conn.connectedAt,
      },
    });
  return conn;
}

export async function deletePayPalConnection(
  userId: string,
  mode: PayPalConnection["mode"]
): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .delete(paypalTable)
    .where(and(eq(paypalTable.userId, userId), eq(paypalTable.mode, mode)))
    .returning({ userId: paypalTable.userId });
  return result.length > 0;
}

// ── Stripe connections ─────────────────────────────────────────────────────

export async function getStripeConnection(
  userId: string,
  mode?: StripeConnection["mode"],
  storeId?: string
): Promise<StripeConnection | undefined> {
  if (
    storeId &&
    !(await getStoreCredentialSource(userId, storeId, "payment"))
  ) {
    return undefined;
  }
  const db = await getDb();
  const selectedMode =
    mode ??
    (
      await db.query.users.findFirst({
        columns: { environment: true },
        where: eq(usersTable.id, userId),
      })
    )?.environment ??
    "sandbox";
  const row = await db.query.stripeConnections.findFirst({
    where: and(
      eq(stripeTable.userId, userId),
      eq(stripeTable.mode, selectedMode)
    ),
  });
  return row ? rowToStripe(row) : undefined;
}

export async function upsertStripeConnection(
  connection: StripeConnection
): Promise<StripeConnection> {
  const db = await getDb();
  await db
    .insert(stripeTable)
    .values(connection)
    .onConflictDoUpdate({
      target: [stripeTable.userId, stripeTable.mode],
      set: {
        secretKeyEncrypted: connection.secretKeyEncrypted,
        webhookSecretEncrypted:
          connection.webhookSecretEncrypted ?? null,
        accountId: connection.accountId,
        connectedAt: connection.connectedAt,
      },
    });
  return connection;
}

export async function deleteStripeConnection(
  userId: string,
  mode: StripeConnection["mode"]
): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .delete(stripeTable)
    .where(and(eq(stripeTable.userId, userId), eq(stripeTable.mode, mode)))
    .returning({ userId: stripeTable.userId });
  return result.length > 0;
}
