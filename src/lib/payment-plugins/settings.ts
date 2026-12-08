import "server-only";

import type { PaymentProviderPlugin } from "@paymug/plugin-sdk";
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
