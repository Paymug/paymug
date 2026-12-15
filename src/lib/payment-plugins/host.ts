import "server-only";

import type {
  PaymentProviderContext,
  PaymentProviderPlugin,
  PluginType,
} from "@paymug/plugin-sdk";
import { readEnvValue } from "@/lib/payment-credentials";
import type { PayPalMode } from "@/lib/types";
import { getPlugin } from "./registry";
import {
  getPluginSettings,
  missingPluginSettings,
  readWebhookSecret,
} from "./settings";
import { modePath } from "../store-mode.utils";

async function readPluginEnv(plugin: PaymentProviderPlugin, mode: PayPalMode) {
  const { required, webhook, optional = [] } = plugin.env[mode];
  const entries = await Promise.all(
    [...required, ...webhook, ...optional].map(
      async (key) => [key, await readEnvValue(key)] as const,
    ),
  );
  const env: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (value) env[key] = value;
  }
  // An environment variable wins over the saved secret.
  const secretKey =
    !plugin.builtIn && plugin.setupWebhook ? webhook[0] : undefined;
  let webhookSecretSaved = false;
  if (secretKey && !env[secretKey]) {
    const saved = await readWebhookSecret(plugin.id, mode);
    if (saved) {
      env[secretKey] = saved;
      webhookSecretSaved = true;
    }
  }
  return {
    env,
    webhookSecretSaved,
    canSetupWebhook:
      Boolean(secretKey) &&
      (webhookSecretSaved || !env[secretKey as string]) &&
      required.every((key) => env[key]),
    missing: required.filter((key) => !env[key]),
    missingWebhook: webhook.filter((key) => !env[key]),
  };
}

function allowedFetch(plugin: PaymentProviderPlugin) {
  return async (url: string, init?: RequestInit) => {
    const target = new URL(url);
    if (
      target.protocol !== "https:" ||
      !plugin.allowedHosts.includes(target.hostname)
    ) {
      throw new Error(`${plugin.name} may not call ${target.origin}`);
    }
    return fetch(target, { ...init, redirect: "manual" });
  };
}

/** SePay's webhook URL is already saved in sellers' SePay accounts. */
export function getPluginWebhookPath(
  id: string,
  userId: string,
  mode: PayPalMode,
) {
  return modePath(
    mode,
    id === "sepay"
      ? `/api/webhooks/sepay/${userId}/${mode}`
      : `/api/webhooks/plugins/${id}/${userId}/${mode}`,
  );
}

export async function getPluginStatus(
  plugin: PaymentProviderPlugin,
  mode: PayPalMode,
  storeId?: string,
) {
  const [env, settings] = await Promise.all([
    readPluginEnv(plugin, mode),
    getPluginSettings(plugin, storeId, mode),
  ]);
  const { missing, missingWebhook, webhookSecretSaved, canSetupWebhook } = env;
  const missingSettings = missingPluginSettings(plugin, settings);
  return {
    envReady: missing.length === 0,
    connected: missing.length === 0 && missingSettings.length === 0,
    webhookReady: missing.length === 0 && missingWebhook.length === 0,
    requiredEnvVars: [...plugin.env[mode].required, ...plugin.env[mode].webhook],
    missingEnvVars: [...missing, ...missingWebhook],
    missingSettings,
    canSetupWebhook,
    webhookSecretSaved,
    optionalEnvVars: plugin.env[mode].optional || [],
  };
}

/** Setup steps done out of all, over test and real payments together. */
export async function getPluginProgress(
  id: string,
  storeId?: string,
  type?: PluginType,
) {
  const plugin = getPlugin(id, type);
  if (!plugin) return { done: 0, total: 0 };
  const requiredSettings = (plugin.settings || []).filter(
    (field) => field.required,
  ).length;
  let done = 0;
  let total = 0;
  for (const mode of ["sandbox", "live"] as const) {
    const status = await getPluginStatus(plugin, mode, storeId);
    const steps = status.requiredEnvVars.length + requiredSettings;
    const missing = status.missingEnvVars.length + status.missingSettings.length;
    total += steps;
    done += Math.max(0, steps - missing);
  }
  return { done, total };
}

/** False when the plugin is not in this build or its setup is unfinished. */
export async function isPluginReady(
  gateway: string,
  mode: PayPalMode,
  storeId?: string,
  type?: PluginType,
): Promise<boolean> {
  const plugin = getPlugin(gateway, type);
  return plugin
    ? (await getPluginStatus(plugin, mode, storeId)).connected
    : false;
}

export async function getPluginConnection(id: string, mode: PayPalMode) {
  const plugin = getPlugin(id, "payment");
  if (!plugin || plugin.builtIn) return undefined;
  const { env, missing, missingWebhook } = await readPluginEnv(plugin, mode);
  if (missing.length) return undefined;
  const context: PaymentProviderContext = Object.freeze({
    mode,
    env: Object.freeze(env),
    fetch: allowedFetch(plugin),
  });
  return { plugin, context, webhookReady: missingWebhook.length === 0 };
}
