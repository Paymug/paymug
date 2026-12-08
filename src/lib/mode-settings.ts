import "server-only";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appMeta } from "@/db/schema";
import type { PayPalMode } from "./types";

/**
 * Settings that sandbox and live keep apart. Live lives under `key`; sandbox
 * gets its own copy, taken from live the first time either side needs one, so
 * later edits never cross over.
 */
const sandboxKey = (key: string) => `sandbox:${key}`;

async function readRow(key: string): Promise<unknown> {
  const db = await getDb();
  const row = await db.query.appMeta.findFirst({ where: eq(appMeta.key, key) });
  return row ? JSON.parse(row.value) : undefined;
}

async function writeRow(key: string, value: unknown) {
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

/** The sandbox copy, created from `live()` when there is none yet. */
export async function readSandboxCopy(
  key: string,
  live: () => unknown = () => readRow(key),
): Promise<unknown> {
  const saved = await readRow(sandboxKey(key));
  if (saved !== undefined) return saved;
  const copy = (await live()) ?? null;
  const db = await getDb();
  await db
    .insert(appMeta)
    .values({
      key: sandboxKey(key),
      value: JSON.stringify(copy),
      updatedAt: new Date().toISOString(),
    })
    .onConflictDoNothing();
  return copy;
}

export async function writeSandboxCopy(key: string, value: unknown) {
  await writeRow(sandboxKey(key), value);
}

export async function readModeSetting(
  key: string,
  mode: PayPalMode,
): Promise<unknown> {
  return mode === "sandbox" ? readSandboxCopy(key) : readRow(key);
}

export async function writeModeSetting(
  key: string,
  mode: PayPalMode,
  value: unknown,
) {
  if (mode === "sandbox") return writeSandboxCopy(key, value);
  // Keep sandbox on what live had before this change.
  await readSandboxCopy(key);
  await writeRow(key, value);
}
