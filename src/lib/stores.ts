import "server-only";

import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { products, stores, users } from "@/db/schema";
import { getDb } from "@/db";
import type { PayPalMode, Store } from "./types";
import type {
  CreateStoreInput,
  StoreCredentialKind,
  UpdateStoreInput,
} from "./stores.types";
import { uid } from "./utils";
import { readSandboxCopy, writeSandboxCopy } from "./mode-settings";
import { slugify } from "./format";
import { parseAbandonmentOptions } from "./abandonment";

/** Same in both modes: the domain, access and on/off state. */
const SHARED_FIELDS = [
  "id",
  "userId",
  "environment",
  "domain",
  "isActive",
  "paymentCredentialSourceStoreId",
  "githubCredentialSourceStoreId",
  "createdAt",
  "updatedAt",
] as const;

const storeKey = (storeId: string) => `store:${storeId}`;

/** Design and settings of a store, with empty fields kept as null. */
function modeFields(store: Store): Record<string, unknown> {
  const shared = new Set<string>(SHARED_FIELDS);
  return Object.fromEntries(
    Object.entries(store)
      .filter(([field]) => !shared.has(field))
      .map(([field, value]) => [field, value ?? null]),
  );
}

async function inMode(live: Store, mode: PayPalMode): Promise<Store> {
  if (mode !== "sandbox") return live;
  const saved = (await readSandboxCopy(storeKey(live.id), () =>
    modeFields(live),
  )) as Record<string, unknown>;
  const settings = Object.fromEntries(
    Object.entries(saved).map(([field, value]) => [field, value ?? undefined]),
  );
  return { ...live, ...settings, environment: "sandbox" };
}

function rowToStore(row: typeof stores.$inferSelect): Store {
  const emailFrom =
    row.emailFrom === "email_from" ? null : row.emailFrom;
  const emailReplyTo =
    row.emailReplyTo === "email_reply_to" ? null : row.emailReplyTo;
  const paymentCredentialSourceStoreId =
    row.paymentCredentialSourceStoreId ===
    "payment_credential_source_store_id"
      ? row.id
      : row.paymentCredentialSourceStoreId;
  const githubCredentialSourceStoreId =
    row.githubCredentialSourceStoreId ===
    "github_credential_source_store_id"
      ? row.id
      : row.githubCredentialSourceStoreId;
  return {
    id: row.id,
    userId: row.userId,
    environment: "live",
    name: row.name,
    slug: row.slug,
    domain: row.domain ?? undefined,
    description: row.description,
    logoImageUrl: row.logoImageUrl ?? undefined,
    coverImageUrl: row.coverImageUrl ?? undefined,
    emailFrom: emailFrom ?? undefined,
    emailReplyTo: emailReplyTo ?? undefined,
    paymentCredentialSourceStoreId:
      paymentCredentialSourceStoreId ?? undefined,
    paymentGateway: row.paymentGateway,
    githubCredentialSourceStoreId:
      githubCredentialSourceStoreId ?? undefined,
    affiliatesEnabled: row.affiliatesEnabled,
    affiliateCommissionType: row.affiliateCommissionType,
    affiliateCommissionValue: row.affiliateCommissionValue,
    affiliateCommissionDuration: row.affiliateCommissionDuration,
    affiliateAttributionModel: row.affiliateAttributionModel,
    emailCampaignsEnabled: row.emailCampaignsEnabled,
    abandonedCheckoutRemindersEnabled:
      row.abandonedCheckoutRemindersEnabled,
    abandonedCheckoutEmailSubject:
      row.abandonedCheckoutEmailSubject ?? undefined,
    abandonedCheckoutEmailBody: row.abandonedCheckoutEmailBody ?? undefined,
    analyticsEnabled: row.analyticsEnabled,
    displayPurchasesEnabled: row.displayPurchasesEnabled,
    analyticsCommerceMetric: row.analyticsCommerceMetric ?? undefined,
    abandonmentPopupEnabled: row.abandonmentPopupEnabled,
    stripeTaxEnabled: row.stripeTaxEnabled,
    abandonmentQuestion: row.abandonmentQuestion ?? undefined,
    abandonmentOptions: parseAbandonmentOptions(row.abandonmentOptions),
    currency: row.currency,
    transactionFeeType: row.transactionFeeType,
    transactionFeeValue: row.transactionFeeValue,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function getStoreById(
  storeId: string,
  userId: string | undefined,
  mode: PayPalMode,
): Promise<Store | undefined> {
  const db = await getDb();
  const row = await db.query.stores.findFirst({
    where: userId
      ? and(
          eq(stores.id, storeId),
          eq(stores.userId, userId),
          eq(stores.isActive, true),
        )
      : and(eq(stores.id, storeId), eq(stores.isActive, true)),
  });
  return row ? inMode(rowToStore(row), mode) : undefined;
}

export async function getActiveStoreForUser(
  userId: string,
  activeStoreId: string | null | undefined,
  mode: PayPalMode,
): Promise<Store | undefined> {
  if (activeStoreId) {
    const activeStore = await getStoreById(activeStoreId, userId, mode);
    if (activeStore) return activeStore;
  }
  const db = await getDb();
  const row = await db.query.stores.findFirst({
    where: and(eq(stores.userId, userId), eq(stores.isActive, true)),
    orderBy: [asc(stores.createdAt)],
  });
  return row ? inMode(rowToStore(row), mode) : undefined;
}

export async function getPrimaryStore(
  mode: PayPalMode,
): Promise<Store | undefined> {
  const db = await getDb();
  const primaryUser = await db.query.users.findFirst({
    orderBy: [asc(users.createdAt)],
  });
  const primaryStoreId =
    primaryUser?.primaryStoreId || primaryUser?.activeStoreId;
  if (primaryUser && primaryStoreId) {
    const activeStore = await getStoreById(
      primaryStoreId,
      primaryUser.id,
      mode,
    );
    if (activeStore) return activeStore;
  }
  const row = await db.query.stores.findFirst({
    where: eq(stores.isActive, true),
    orderBy: [asc(stores.createdAt)],
  });
  return row ? inMode(rowToStore(row), mode) : undefined;
}

export async function listStoresByUser(
  userId: string,
  mode: PayPalMode,
): Promise<Store[]> {
  const db = await getDb();
  const rows = await db.query.stores.findMany({
    where: eq(stores.userId, userId),
    orderBy: [asc(stores.createdAt)],
  });
  return Promise.all(rows.map((row) => inMode(rowToStore(row), mode)));
}

/** Stores of past orders, deactivated ones included. */
export async function listStoresByIds(
  storeIds: string[],
  mode: PayPalMode,
): Promise<Store[]> {
  if (!storeIds.length) return [];
  const db = await getDb();
  const rows = await db.query.stores.findMany({
    where: inArray(stores.id, storeIds),
  });
  return Promise.all(rows.map((row) => inMode(rowToStore(row), mode)));
}

export async function getStoreBySlug(
  slug: string,
  mode: PayPalMode,
  { includeInactive = false }: { includeInactive?: boolean } = {},
): Promise<Store | undefined> {
  const db = await getDb();
  const active = includeInactive ? undefined : eq(stores.isActive, true);
  if (mode !== "sandbox") {
    const row = await db.query.stores.findFirst({
      where: and(eq(stores.slug, slug), active),
    });
    return row ? rowToStore(row) : undefined;
  }
  // Sandbox has its own addresses, kept in each store's sandbox copy.
  const rows = await db.query.stores.findMany({ where: active });
  for (const row of rows) {
    const store = await inMode(rowToStore(row), mode);
    if (store.slug === slug) return store;
  }
  return undefined;
}

export async function createStore(
  input: CreateStoreInput
): Promise<Store> {
  const db = await getDb();
  const owner = await db.query.users.findFirst({
    columns: { primaryStoreId: true },
    where: eq(users.id, input.userId),
  });
  const now = new Date().toISOString();
  const storeId = uid();
  const storeSlug = `${slugify(input.name) || "store"}-${storeId.slice(0, 6)}`;
  const store: Store = {
    id: storeId,
    userId: input.userId,
    environment: "live",
    name: input.name,
    slug: storeSlug,
    domain: undefined,
    description: input.description || "",
    logoImageUrl: input.logoImageUrl,
    coverImageUrl: input.coverImageUrl,
    paymentCredentialSourceStoreId: undefined,
    paymentGateway: "paypal",
    githubCredentialSourceStoreId: undefined,
    affiliatesEnabled: true,
    affiliateCommissionType: "percentage",
    affiliateCommissionValue: 10,
    affiliateCommissionDuration: "one_time",
    affiliateAttributionModel: "last_click",
    emailCampaignsEnabled: true,
    abandonedCheckoutRemindersEnabled: false,
    analyticsEnabled: false,
    displayPurchasesEnabled: false,
    analyticsCommerceMetric: undefined,
    abandonmentPopupEnabled: false,
    stripeTaxEnabled: false,
    abandonmentQuestion: undefined,
    abandonmentOptions: [],
    currency: "USD",
    transactionFeeType: "fixed",
    transactionFeeValue: 0,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  const { environment: _environment, ...row } = store;
  await db.insert(stores).values({
    ...row,
    logoImageUrl: store.logoImageUrl ?? null,
    coverImageUrl: store.coverImageUrl ?? null,
    domain: null,
    emailFrom: null,
    emailReplyTo: null,
    analyticsCommerceMetric: null,
    abandonmentQuestion: null,
    abandonmentOptions: "[]",
    paymentCredentialSourceStoreId:
      store.paymentCredentialSourceStoreId ?? null,
    githubCredentialSourceStoreId:
      store.githubCredentialSourceStoreId ?? null,
  });
  await db
    .update(users)
    .set({
      activeStoreId: store.id,
      primaryStoreId: owner?.primaryStoreId || store.id,
      storeName: store.name,
      storeSlug: store.slug,
    })
    .where(eq(users.id, input.userId));
  return store;
}

export async function activateStore(
  storeId: string,
  userId: string,
): Promise<Store | undefined> {
  const db = await getDb();
  const store = await getStoreById(storeId, userId, "live");
  if (!store) return undefined;
  await db
    .update(users)
    .set({
      activeStoreId: store.id,
      storeName: store.name,
      storeSlug: store.slug,
    })
    .where(eq(users.id, userId));
  return store;
}

export async function deactivateStore(
  storeId: string,
  userId: string,
): Promise<Store | undefined> {
  const db = await getDb();
  const store = await getStoreById(storeId, userId, "live");
  if (!store) return undefined;
  const replacementRow = await db.query.stores.findFirst({
    where: and(
      eq(stores.userId, userId),
      eq(stores.isActive, true),
      ne(stores.id, storeId),
    ),
    orderBy: [asc(stores.createdAt)],
  });
  if (!replacementRow) {
    throw new Error("Create or reactivate another store before deactivating this one");
  }
  const owner = await db.query.users.findFirst({
    columns: { primaryStoreId: true },
    where: eq(users.id, userId),
  });
  const replacement = rowToStore(replacementRow);
  await db
    .update(stores)
    .set({ isActive: false, updatedAt: new Date().toISOString() })
    .where(and(eq(stores.id, storeId), eq(stores.userId, userId)));
  await db
    .update(users)
    .set({
      activeStoreId: replacement.id,
      ...(owner?.primaryStoreId === storeId
        ? { primaryStoreId: replacement.id }
        : {}),
      storeName: replacement.name,
      storeSlug: replacement.slug,
    })
    .where(eq(users.id, userId));
  return replacement;
}

export async function reactivateStore(
  storeId: string,
  userId: string,
): Promise<Store | undefined> {
  const db = await getDb();
  const updated = await db
    .update(stores)
    .set({ isActive: true, updatedAt: new Date().toISOString() })
    .where(and(eq(stores.id, storeId), eq(stores.userId, userId)))
    .returning();
  return updated[0] ? rowToStore(updated[0]) : undefined;
}

export async function setPrimaryStore(
  storeId: string,
  userId: string,
): Promise<Store | undefined> {
  const db = await getDb();
  const store = await getStoreById(storeId, userId, "live");
  if (!store) return undefined;
  await db
    .update(users)
    .set({ primaryStoreId: store.id })
    .where(eq(users.id, userId));
  return store;
}

export async function updateStore(
  storeId: string,
  userId: string,
  input: UpdateStoreInput,
  mode: PayPalMode,
): Promise<Store | undefined> {
  const db = await getDb();
  const slug = input.slug === undefined ? undefined : slugify(input.slug);
  if (input.slug !== undefined && !slug) {
    throw new Error("Enter a valid store slug");
  }
  if (slug !== undefined) {
    const existingStore = await getStoreBySlug(slug, mode);
    if (existingStore && existingStore.id !== storeId) {
      throw new Error("Store slug already taken");
    }
  }
  const live = await getStoreById(storeId, userId, "live");
  if (!live) return undefined;
  const feeChanged =
    input.transactionFeeType !== undefined ||
    input.transactionFeeValue !== undefined;
  if (mode === "sandbox") {
    // Only the domain reaches the live row; the rest stays in sandbox.
    const current = await inMode(live, mode);
    const shared = new Set<string>(SHARED_FIELDS);
    const changes = Object.fromEntries(
      Object.entries(input).filter(
        ([field, value]) => value !== undefined && !shared.has(field),
      ),
    );
    await writeSandboxCopy(storeKey(storeId), {
      ...modeFields(current),
      ...changes,
      ...(slug !== undefined ? { slug } : {}),
    });
    input = { domain: input.domain };
  } else {
    // Keep sandbox on what live had before this change.
    const sandbox = await inMode(live, "sandbox");
    if (slug !== undefined) {
      await writeSandboxCopy(storeKey(storeId), modeFields(sandbox));
    }
  }
  const liveSlug = mode === "live" ? slug : undefined;
  await db
    .update(stores)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(liveSlug !== undefined ? { slug: liveSlug } : {}),
      ...(input.domain !== undefined ? { domain: input.domain } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.logoImageUrl !== undefined
        ? { logoImageUrl: input.logoImageUrl }
        : {}),
      ...(input.coverImageUrl !== undefined
        ? { coverImageUrl: input.coverImageUrl }
        : {}),
      ...(input.emailFrom !== undefined
        ? { emailFrom: input.emailFrom }
        : {}),
      ...(input.emailReplyTo !== undefined
        ? { emailReplyTo: input.emailReplyTo }
        : {}),
      ...(input.paymentGateway !== undefined
        ? { paymentGateway: input.paymentGateway }
        : {}),
      ...(input.affiliatesEnabled !== undefined
        ? { affiliatesEnabled: input.affiliatesEnabled }
        : {}),
      ...(input.affiliateCommissionType !== undefined
        ? { affiliateCommissionType: input.affiliateCommissionType }
        : {}),
      ...(input.affiliateCommissionValue !== undefined
        ? { affiliateCommissionValue: input.affiliateCommissionValue }
        : {}),
      ...(input.affiliateCommissionDuration !== undefined
        ? { affiliateCommissionDuration: input.affiliateCommissionDuration }
        : {}),
      ...(input.affiliateAttributionModel !== undefined
        ? { affiliateAttributionModel: input.affiliateAttributionModel }
        : {}),
      ...(input.emailCampaignsEnabled !== undefined
        ? { emailCampaignsEnabled: input.emailCampaignsEnabled }
        : {}),
      ...(input.abandonedCheckoutRemindersEnabled !== undefined
        ? {
            abandonedCheckoutRemindersEnabled:
              input.abandonedCheckoutRemindersEnabled,
          }
        : {}),
      ...(input.abandonedCheckoutEmailSubject !== undefined
        ? { abandonedCheckoutEmailSubject: input.abandonedCheckoutEmailSubject }
        : {}),
      ...(input.abandonedCheckoutEmailBody !== undefined
        ? { abandonedCheckoutEmailBody: input.abandonedCheckoutEmailBody }
        : {}),
      ...(input.analyticsEnabled !== undefined
        ? { analyticsEnabled: input.analyticsEnabled }
        : {}),
      ...(input.displayPurchasesEnabled !== undefined
        ? { displayPurchasesEnabled: input.displayPurchasesEnabled }
        : {}),
      ...(input.analyticsCommerceMetric !== undefined
        ? { analyticsCommerceMetric: input.analyticsCommerceMetric }
        : {}),
      ...(input.abandonmentPopupEnabled !== undefined
        ? { abandonmentPopupEnabled: input.abandonmentPopupEnabled }
        : {}),
      ...(input.stripeTaxEnabled !== undefined
        ? { stripeTaxEnabled: input.stripeTaxEnabled }
        : {}),
      ...(input.abandonmentQuestion !== undefined
        ? { abandonmentQuestion: input.abandonmentQuestion }
        : {}),
      ...(input.abandonmentOptions !== undefined
        ? { abandonmentOptions: JSON.stringify(input.abandonmentOptions) }
        : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.transactionFeeType !== undefined
        ? { transactionFeeType: input.transactionFeeType }
        : {}),
      ...(input.transactionFeeValue !== undefined
        ? { transactionFeeValue: input.transactionFeeValue }
        : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(and(eq(stores.id, storeId), eq(stores.userId, userId)));
  if (input.name !== undefined || liveSlug !== undefined) {
    await db
      .update(users)
      .set({
        ...(input.name !== undefined ? { storeName: input.name } : {}),
        ...(liveSlug !== undefined ? { storeSlug: liveSlug } : {}),
      })
      .where(
        and(eq(users.id, userId), eq(users.activeStoreId, storeId)),
      );
  }
  const updated = await getStoreById(storeId, userId, mode);
  if (feeChanged && updated) {
    // The fee is configured per store and applies to every product.
    await db
      .update(products)
      .set({
        transactionFeeType: updated.transactionFeeType,
        transactionFeeValue: updated.transactionFeeValue,
      })
      .where(
        and(
          eq(products.storeId, storeId),
          eq(products.userId, userId),
          eq(products.environment, mode),
        ),
      );
  }
  return updated;
}

export async function getStoreCredentialSource(
  userId: string,
  storeId: string,
  kind: StoreCredentialKind
): Promise<string | undefined> {
  const store = await getStoreById(storeId, userId, "live");
  if (!store) return undefined;
  return kind === "payment"
    ? store.paymentCredentialSourceStoreId
    : store.githubCredentialSourceStoreId;
}

export async function enableStoreCredential(
  userId: string,
  storeId: string,
  kind: StoreCredentialKind
): Promise<void> {
  const db = await getDb();
  await db
    .update(stores)
    .set(
      kind === "payment"
        ? { paymentCredentialSourceStoreId: storeId }
        : { githubCredentialSourceStoreId: storeId }
    )
    .where(and(eq(stores.id, storeId), eq(stores.userId, userId)));
}
