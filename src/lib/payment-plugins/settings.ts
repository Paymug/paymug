import "server-only";

import type { PaymentProviderPlugin } from "@paymug/plugin-sdk";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appMeta } from "@/db/schema";
import { decryptSecret, encryptSecret } from "../crypto";
import { readModeSetting, writeModeSetting } from "../mode-settings";
import type { PayPalMode } from "../types";

const settingsKey = (storeId: string, pluginId: string) =>
  `plugin-settings:${storeId}:${pluginId}`;

/** Only the fields the plugin declares, trimmed. */
function pickSettings(plugin: PaymentProviderPlugin, input: unknown) {
  const source = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  const settings: Record<string, string> = {};
  for (const { key } of plugin.settings || []) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) {
      settings[key] = value.trim().slice(0, 500);
    }
  }
  return settings;
}

export async function getPluginSettings(
  plugin: PaymentProviderPlugin,
  storeId: string | undefined,
  mode: PayPalMode,
) {
  if (!storeId || !plugin.settings) return {};
  return pickSettings(
    plugin,
    await readModeSetting(settingsKey(storeId, plugin.id), mode),
  );
}

export async function savePluginSettings(
  plugin: PaymentProviderPlugin,
  storeId: string,
  mode: PayPalMode,
  input: unknown,
) {
  const settings = pickSettings(plugin, input);
  await writeModeSetting(settingsKey(storeId, plugin.id), mode, settings);
  return settings;
}

/** Labels of required fields that are still empty. */
export function missingPluginSettings(
  plugin: PaymentProviderPlugin,
  settings: Record<string, string>,
) {
  return (plugin.settings || [])
    .filter((field) => field.required && !settings[field.key])
    .map((field) => field.label);
}

// Not a mode setting: sandbox must never be copied from live. One account per
// installation, like the environment variables it stands in for.
const webhookSecretKey = (pluginId: string, mode: PayPalMode) =>
  `plugin-webhook-secret:${mode}:${pluginId}`;

/** The secret saved by the "Set up webhook" button, if any. */
export async function readWebhookSecret(pluginId: string, mode: PayPalMode) {
  const db = await getDb();
  const row = await db.query.appMeta.findFirst({
    where: eq(appMeta.key, webhookSecretKey(pluginId, mode)),
  });
  // Unreadable after ENCRYPTION_SECRET changes: set up the webhook again.
  return row ? decryptSecret(row.value).catch(() => undefined) : undefined;
}

export async function saveWebhookSecret(
  pluginId: string,
  mode: PayPalMode,
  secret: string,
) {
  const db = await getDb();
  const values = {
    value: await encryptSecret(secret),
    updatedAt: new Date().toISOString(),
  };
  await db
    .insert(appMeta)
    .values({ key: webhookSecretKey(pluginId, mode), ...values })
    .onConflictDoUpdate({ target: appMeta.key, set: values });
}
