import "server-only";

import type { PaymentProviderPlugin } from "@paymug/plugin-sdk";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appMeta } from "@/db/schema";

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
  storeId?: string,
) {
  if (!storeId || !plugin.settings) return {};
  const db = await getDb();
  const row = await db.query.appMeta.findFirst({
    where: eq(appMeta.key, settingsKey(storeId, plugin.id)),
  });
  return pickSettings(plugin, row ? JSON.parse(row.value) : undefined);
}

export async function savePluginSettings(
  plugin: PaymentProviderPlugin,
  storeId: string,
  input: unknown,
) {
  const settings = pickSettings(plugin, input);
  const values = {
    value: JSON.stringify(settings),
    updatedAt: new Date().toISOString(),
  };
  const db = await getDb();
  await db
    .insert(appMeta)
    .values({ key: settingsKey(storeId, plugin.id), ...values })
    .onConflictDoUpdate({ target: appMeta.key, set: values });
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
