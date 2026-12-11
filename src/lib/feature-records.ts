import "server-only";

import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import {
  apiKeys as apiKeysTable,
  featureRecords as featureRecordsTable,
  users as usersTable,
} from "@/db/schema";
import type {
  ApiKeyRecord,
  DashboardFeatureKey,
  FeatureRecord,
  FeatureRecordInput,
  FeatureRecordValue,
} from "./feature-records.types";
import { uid } from "./utils";
import { nextSubscriptionEvents } from "./subscription-events.utils";
import { parseApiKeyScopes } from "./api-key-scopes";
import {
  emitCreatedFeatureWebhook,
  emitUpdatedFeatureWebhook,
} from "./outbound-webhook-commerce.utils";

function parseFeatureData(
  value: string
): FeatureRecord["data"] {
  try {
    return JSON.parse(value) as FeatureRecord["data"];
  } catch {
    return {};
  }
}

export function mapFeatureRecord(
  row: typeof featureRecordsTable.$inferSelect
): FeatureRecord {
  return {
    id: row.id,
    userId: row.userId,
    environment: row.environment,
    feature: row.feature as DashboardFeatureKey,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    status: row.status,
    data: parseFeatureData(row.data),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapApiKey(row: typeof apiKeysTable.$inferSelect): ApiKeyRecord {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    keyPrefix: row.keyPrefix,
    scopes: parseApiKeyScopes(row.scopes),
    lastUsedAt: row.lastUsedAt ?? undefined,
    expiresAt: row.expiresAt ?? undefined,
    revokedAt: row.revokedAt ?? undefined,
    createdAt: row.createdAt,
  };
}

export async function listFeatureRecords(
  userId: string,
  feature: DashboardFeatureKey,
  environment?: FeatureRecord["environment"]
): Promise<FeatureRecord[]> {
  const db = await getDb();
  const rows = await db.query.featureRecords.findMany({
    where: and(
      eq(featureRecordsTable.userId, userId),
      eq(featureRecordsTable.feature, feature),
      ...(environment
        ? [eq(featureRecordsTable.environment, environment)]
        : [])
    ),
    orderBy: [desc(featureRecordsTable.createdAt)],
  });
  return rows.map(mapFeatureRecord);
}

/** JSON field in `data` that overrides `createdAt` as the activity date. */
const featureActivityDateField: Partial<Record<DashboardFeatureKey, string>> = {
  campaigns: "sentAt",
  "affiliate-clicks": "clickedAt",
  "affiliate-payouts": "paidAt",
};

function featureActivityDate(feature: DashboardFeatureKey): SQL<string> {
  const field = featureActivityDateField[feature];
  if (!field) return sql<string>`${featureRecordsTable.createdAt}`;
  // Mirrors `String(data.<field> || createdAt)` in the dashboard utils.
  return sql<string>`coalesce(nullif(json_extract(${featureRecordsTable.data}, ${`$.${field}`}), ''), ${featureRecordsTable.createdAt})`;
}

/**
 * Feature records whose activity date (see `featureActivityDateField`) falls
 * within [from, to] (UTC `YYYY-MM-DD`, inclusive). Callers should pad the
 * range by a day to absorb timezone shifts.
 */
export async function listFeatureRecordsInRange(
  userId: string,
  feature: DashboardFeatureKey,
  environment: FeatureRecord["environment"] | undefined,
  from: string,
  to: string
): Promise<FeatureRecord[]> {
  const db = await getDb();
  const activityDate = featureActivityDate(feature);
  const rows = await db.query.featureRecords.findMany({
    where: and(
      eq(featureRecordsTable.userId, userId),
      eq(featureRecordsTable.feature, feature),
      ...(environment
        ? [eq(featureRecordsTable.environment, environment)]
        : []),
      sql`${activityDate} >= ${`${from}T00:00:00.000Z`}`,
      sql`${activityDate} <= ${`${to}T23:59:59.999Z`}`
    ),
    orderBy: [desc(featureRecordsTable.createdAt)],
  });
  return rows.map(mapFeatureRecord);
}

/** Earliest activity date (UTC ISO) across the given features, in one query. */
export async function getEarliestFeatureActivityDate(
  userId: string,
  features: DashboardFeatureKey[],
  environment?: FeatureRecord["environment"]
): Promise<string | undefined> {
  if (features.length === 0) return undefined;
  const db = await getDb();
  const overrides = features.filter((feature) => featureActivityDateField[feature]);
  const activityDate = overrides.length
    ? sql<string>`case ${featureRecordsTable.feature} ${sql.join(
        overrides.map(
          (feature) => sql`when ${feature} then ${featureActivityDate(feature)}`
        ),
        sql` `
      )} else ${featureRecordsTable.createdAt} end`
    : sql<string>`${featureRecordsTable.createdAt}`;
  const [row] = await db
    .select({ earliest: sql<string | null>`min(${activityDate})` })
    .from(featureRecordsTable)
    .where(
      and(
        eq(featureRecordsTable.userId, userId),
        inArray(featureRecordsTable.feature, features),
        ...(environment
          ? [eq(featureRecordsTable.environment, environment)]
          : [])
      )
    );
  return row?.earliest ?? undefined;
}

export async function findFeatureRecord(
  id: string,
  userId?: string
): Promise<FeatureRecord | undefined> {
  const db = await getDb();
  const row = await db.query.featureRecords.findFirst({
    where: userId
      ? and(
          eq(featureRecordsTable.id, id),
          eq(featureRecordsTable.userId, userId)
        )
      : eq(featureRecordsTable.id, id),
  });
  return row ? mapFeatureRecord(row) : undefined;
}

export async function findFeatureRecordByTitle(
  userId: string,
  feature: DashboardFeatureKey,
  title: string,
  environment?: FeatureRecord["environment"]
): Promise<FeatureRecord | undefined> {
  const db = await getDb();
  const row = await db.query.featureRecords.findFirst({
    where: and(
      eq(featureRecordsTable.userId, userId),
      eq(featureRecordsTable.feature, feature),
      eq(featureRecordsTable.title, title),
      ...(environment
        ? [eq(featureRecordsTable.environment, environment)]
        : [])
    ),
  });
  return row ? mapFeatureRecord(row) : undefined;
}

export async function findFeatureRecordBySubtitle(
  userId: string,
  feature: DashboardFeatureKey,
  subtitle: string,
  environment?: FeatureRecord["environment"]
): Promise<FeatureRecord | undefined> {
  const db = await getDb();
  const row = await db.query.featureRecords.findFirst({
    where: and(
      eq(featureRecordsTable.userId, userId),
      eq(featureRecordsTable.feature, feature),
      eq(featureRecordsTable.subtitle, subtitle),
      ...(environment
        ? [eq(featureRecordsTable.environment, environment)]
        : [])
    ),
  });
  return row ? mapFeatureRecord(row) : undefined;
}

export async function findFeatureRecordByDataValue(
  feature: DashboardFeatureKey,
  key: string,
  value: string,
  environment?: FeatureRecord["environment"],
  userId?: string,
): Promise<FeatureRecord | undefined> {
  const db = await getDb();
  const row = await db.query.featureRecords.findFirst({
    where: and(
      eq(featureRecordsTable.feature, feature),
      ...(environment
        ? [eq(featureRecordsTable.environment, environment)]
        : []),
      ...(userId ? [eq(featureRecordsTable.userId, userId)] : []),
      sql`json_extract(${featureRecordsTable.data}, ${`$.${key}`}) = ${value}`,
    ),
  });
  return row ? mapFeatureRecord(row) : undefined;
}

export async function createFeatureRecord(
  userId: string,
  feature: DashboardFeatureKey,
  input: FeatureRecordInput
): Promise<FeatureRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const createdAt = input.createdAt || now;
  const environment =
    input.environment ||
    (input.data?.environment === "live" ? "live" : undefined) ||
    (input.data?.environment === "sandbox" ? "sandbox" : undefined) ||
    (
      await db.query.users.findFirst({
        columns: { environment: true },
        where: eq(usersTable.id, userId),
      })
    )?.environment ||
    "sandbox";
  const id = uid();
  await db.insert(featureRecordsTable).values({
    id,
    userId,
    environment,
    feature,
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || null,
    status: input.status || "active",
    data: JSON.stringify(input.data || {}),
    createdAt,
    updatedAt: now,
  });
  const record = (await findFeatureRecord(id, userId))!;
  await emitCreatedFeatureWebhook(record);
  return record;
}

export async function updateFeatureRecord(
  id: string,
  userId: string,
  input: Partial<FeatureRecordInput>
): Promise<FeatureRecord | undefined> {
  const db = await getDb();
  const previous = await findFeatureRecord(id, userId);
  let nextData = input.data;
  if (
    previous?.feature === "subscriptions" &&
    (input.status !== undefined || input.data !== undefined)
  ) {
    // The saved event list is read fresh here, so a caller that holds an
    // older copy of the record cannot wipe it out.
    const events = nextSubscriptionEvents({
      previous,
      nextStatus: input.status ?? previous.status,
      nextData: input.data ?? previous.data,
      now: new Date().toISOString(),
    });
    if (events) {
      nextData = {
        ...(input.data ?? previous.data),
        events: events as unknown as FeatureRecordValue[],
      };
    }
  }
  await db
    .update(featureRecordsTable)
    .set({
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.subtitle !== undefined
        ? { subtitle: input.subtitle.trim() || null }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(nextData !== undefined ? { data: JSON.stringify(nextData) } : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(featureRecordsTable.id, id),
        eq(featureRecordsTable.userId, userId)
      )
    );
  const updated = await findFeatureRecord(id, userId);
  await emitUpdatedFeatureWebhook(previous, updated);
  return updated;
}

export async function deleteFeatureRecord(
  id: string,
  userId: string
): Promise<boolean> {
  const db = await getDb();
  const deleted = await db
    .delete(featureRecordsTable)
    .where(
      and(
        eq(featureRecordsTable.id, id),
        eq(featureRecordsTable.userId, userId)
      )
    )
    .returning({ id: featureRecordsTable.id });
  return deleted.length > 0;
}

export async function listApiKeys(
  userId: string,
  environment: "sandbox" | "live",
): Promise<ApiKeyRecord[]> {
  const db = await getDb();
  const rows = await db.query.apiKeys.findMany({
    where: and(
      eq(apiKeysTable.userId, userId),
      eq(apiKeysTable.environment, environment),
    ),
    orderBy: [desc(apiKeysTable.createdAt)],
  });
  return rows.map(mapApiKey);
}

export async function insertApiKey(input: {
  userId: string;
  environment: "sandbox" | "live";
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: string[];
  expiresAt?: string;
}): Promise<ApiKeyRecord> {
  const db = await getDb();
  const id = uid();
  await db.insert(apiKeysTable).values({
    id,
    userId: input.userId,
    environment: input.environment,
    name: input.name,
    keyPrefix: input.keyPrefix,
    keyHash: input.keyHash,
    scopes: JSON.stringify(input.scopes),
    expiresAt: input.expiresAt || null,
    createdAt: new Date().toISOString(),
  });
  const row = await db.query.apiKeys.findFirst({
    where: eq(apiKeysTable.id, id),
  });
  return mapApiKey(row!);
}

export async function revokeApiKey(
  id: string,
  userId: string
): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .update(apiKeysTable)
    .set({ revokedAt: new Date().toISOString() })
    .where(and(eq(apiKeysTable.id, id), eq(apiKeysTable.userId, userId)))
    .returning({ id: apiKeysTable.id });
  return result.length > 0;
}

export async function findApiKeyByHash(
  keyHash: string,
  environment: "sandbox" | "live",
): Promise<ApiKeyRecord | undefined> {
  const db = await getDb();
  const row = await db.query.apiKeys.findFirst({
    where: and(
      eq(apiKeysTable.keyHash, keyHash),
      eq(apiKeysTable.environment, environment),
    ),
  });
  if (!row || row.revokedAt) return undefined;
  if (row.expiresAt && new Date(row.expiresAt) <= new Date()) return undefined;
  await db
    .update(apiKeysTable)
    .set({ lastUsedAt: new Date().toISOString() })
    .where(eq(apiKeysTable.id, row.id));
  return mapApiKey(row);
}
