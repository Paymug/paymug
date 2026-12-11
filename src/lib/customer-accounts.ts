import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  customerAccessTokens,
  customerAccounts,
  featureRecords,
  orders,
} from "@/db/schema";
import type { CustomerAccount } from "./customer-auth.types";
import type { CustomerProfileUpdateInput } from "./customer-accounts.types";
import { hashCustomerAccessToken } from "./customer-token.utils";
import { uid } from "./utils";

function rowToCustomerAccount(
  row: typeof customerAccounts.$inferSelect
): CustomerAccount {
  return {
    id: row.id,
    environment: row.environment,
    email: row.email,
    name: row.name ?? undefined,
    avatarImageUrl: row.avatarImageUrl ?? undefined,
    passwordHash: row.passwordHash ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function findCustomerByEmail(
  email: string,
  environment: "sandbox" | "live",
): Promise<CustomerAccount | undefined> {
  const db = await getDb();
  const row = await db.query.customerAccounts.findFirst({
    where: and(
      eq(customerAccounts.email, email.trim().toLowerCase()),
      eq(customerAccounts.environment, environment),
    ),
  });
  return row ? rowToCustomerAccount(row) : undefined;
}

export async function listCustomerAccountsByEmails(
  emails: string[],
  environment: "sandbox" | "live",
): Promise<CustomerAccount[]> {
  const normalized = [...new Set(emails.map((email) => email.trim().toLowerCase()))];
  if (normalized.length === 0) return [];
  const db = await getDb();
  // D1 caps bound parameters at 100 per query.
  const chunkSize = 90;
  const accounts: CustomerAccount[] = [];
  for (let offset = 0; offset < normalized.length; offset += chunkSize) {
    const rows = await db.query.customerAccounts.findMany({
      where: and(
        eq(customerAccounts.environment, environment),
        inArray(
          customerAccounts.email,
          normalized.slice(offset, offset + chunkSize),
        ),
      ),
    });
    accounts.push(...rows.map(rowToCustomerAccount));
  }
  return accounts;
}

export async function findCustomerById(
  id: string
): Promise<CustomerAccount | undefined> {
  const db = await getDb();
  const row = await db.query.customerAccounts.findFirst({
    where: eq(customerAccounts.id, id),
  });
  return row ? rowToCustomerAccount(row) : undefined;
}

export async function getOrCreateCustomerAccount(
  email: string,
  environment: "sandbox" | "live",
): Promise<CustomerAccount> {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await findCustomerByEmail(normalizedEmail, environment);
  if (existing) return existing;
  const db = await getDb();
  const now = new Date().toISOString();
  const customer: CustomerAccount = {
    id: uid(),
    environment,
    email: normalizedEmail,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(customerAccounts).values({
    ...customer,
    passwordHash: null,
  });
  return customer;
}

export async function customerHasPortalAccess(
  email: string,
  environment: "sandbox" | "live",
): Promise<boolean> {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const [order, subscription, subscriber, invoice] = await Promise.all([
    db.query.orders.findFirst({
      columns: { id: true },
      where: sql`lower(${orders.customerEmail}) = ${normalizedEmail} AND ${orders.environment} = ${environment} AND ${orders.status} IN ('paid', 'refunded')`,
    }),
    db.query.featureRecords.findFirst({
      columns: { id: true },
      where: sql`lower(${featureRecords.subtitle}) = ${normalizedEmail} AND ${featureRecords.feature} = 'subscriptions' AND ${featureRecords.environment} = ${environment}`,
    }),
    db.query.featureRecords.findFirst({
      columns: { id: true },
      where: sql`lower(${featureRecords.title}) = ${normalizedEmail} AND ${featureRecords.feature} = 'subscribers' AND ${featureRecords.environment} = ${environment}`,
    }),
    // So someone who was only ever sent an invoice can sign in to pay it.
    db.query.featureRecords.findFirst({
      columns: { id: true },
      where: sql`lower(${featureRecords.subtitle}) = ${normalizedEmail} AND ${featureRecords.feature} = 'invoices' AND ${featureRecords.environment} = ${environment}`,
    }),
  ]);
  return Boolean(order || subscription || subscriber || invoice);
}

export async function saveCustomerAccessToken(
  customerId: string,
  token: string,
  expiresAt: string
): Promise<void> {
  const db = await getDb();
  await db.insert(customerAccessTokens).values({
    id: uid(),
    customerId,
    tokenHash: hashCustomerAccessToken(token),
    expiresAt,
    createdAt: new Date().toISOString(),
  });
}

export async function consumeCustomerAccessToken(
  token: string
): Promise<CustomerAccount | undefined> {
  const db = await getDb();
  const row = await db.query.customerAccessTokens.findFirst({
    where: eq(
      customerAccessTokens.tokenHash,
      hashCustomerAccessToken(token)
    ),
  });
  if (
    !row ||
    row.usedAt ||
    new Date(row.expiresAt).getTime() <= Date.now()
  ) {
    return undefined;
  }
  await db
    .update(customerAccessTokens)
    .set({ usedAt: new Date().toISOString() })
    .where(eq(customerAccessTokens.id, row.id));
  return findCustomerById(row.customerId);
}

export async function updateCustomerPassword(
  customerId: string,
  passwordHash: string
): Promise<void> {
  const db = await getDb();
  await db
    .update(customerAccounts)
    .set({
      passwordHash,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(customerAccounts.id, customerId));
}

export async function updateCustomerProfile(
  customerId: string,
  input: CustomerProfileUpdateInput,
): Promise<void> {
  const db = await getDb();
  await db
    .update(customerAccounts)
    .set({
      name: input.name || null,
      avatarImageUrl: input.avatarImageUrl || null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(customerAccounts.id, customerId));
}
