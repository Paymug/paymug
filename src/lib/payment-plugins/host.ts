import "server-only";

import type {
  PaymentProviderContext,
  PaymentProviderPlugin,
} from "@paymug/plugin-sdk";
import { readEnvValue } from "@/lib/payment-credentials";
import type { PayPalMode } from "@/lib/types";
import { getPaymentPlugin } from "./registry";

async function readPluginEnv(plugin: PaymentProviderPlugin, mode: PayPalMode) {
  const { required, webhook } = plugin.env[mode];
  const entries = await Promise.all(
    [...required, ...webhook].map(
      async (key) => [key, await readEnvValue(key)] as const,
    ),
  );
  const env: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (value) env[key] = value;
  }
  return {
    env,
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
  return id === "sepay"
    ? `/api/webhooks/sepay/${userId}/${mode}`
    : `/api/webhooks/plugins/${id}/${userId}/${mode}`;
}

export async function getPluginStatus(
  plugin: PaymentProviderPlugin,
  mode: PayPalMode,
) {
  const { missing, missingWebhook } = await readPluginEnv(plugin, mode);
  return {
    connected: missing.length === 0,
    webhookReady: missing.length === 0 && missingWebhook.length === 0,
    requiredEnvVars: [...plugin.env[mode].required, ...plugin.env[mode].webhook],
    missingEnvVars: [...missing, ...missingWebhook],
  };
}

/** False when the plugin is not in this build or its credentials are missing. */
export async function isPluginReady(
  gateway: string,
  mode: PayPalMode,
): Promise<boolean> {
  const plugin = getPaymentPlugin(gateway);
  return plugin ? (await getPluginStatus(plugin, mode)).connected : false;
}

export async function getPluginConnection(id: string, mode: PayPalMode) {
  const plugin = getPaymentPlugin(id);
  if (!plugin) return undefined;
  const { env, missing, missingWebhook } = await readPluginEnv(plugin, mode);
  if (missing.length) return undefined;
  const context: PaymentProviderContext = Object.freeze({
    mode,
    env: Object.freeze(env),
    fetch: allowedFetch(plugin),
  });
  return { plugin, context, webhookReady: missingWebhook.length === 0 };
}
