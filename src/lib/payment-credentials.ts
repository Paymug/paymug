import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PAYPAL_ENV_KEYS } from "@paymug/plugin-paypal/index";
import { STRIPE_ENV_KEYS } from "@paymug/plugin-stripe/index";
import { getDb } from "@/db";
import { users as usersTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { PayPalMode } from "./types";
import type {
  PayPalCredentialConfig,
  StripeCredentialConfig,
} from "./payment-credentials.types";

export function getPayPalRequiredEnvKeys(mode: PayPalMode): string[] {
  return Object.values(PAYPAL_ENV_KEYS[mode]);
}

export function getStripeRequiredEnvKeys(mode: PayPalMode): string[] {
  const { secretKey, webhookSecret } = STRIPE_ENV_KEYS[mode];
  return [secretKey, webhookSecret];
}

export async function readEnvValue(key: string): Promise<string | undefined> {
  let cloudflareEnvironment: Record<string, unknown> = {};
  try {
    const { env } = await getCloudflareContext({ async: true });
    cloudflareEnvironment = env as unknown as Record<string, unknown>;
  } catch {
    cloudflareEnvironment = {};
  }
  const processValue = process.env[key]?.trim();
  const cloudflareValue = cloudflareEnvironment[key];
  return (
    processValue ||
    (typeof cloudflareValue === "string"
      ? cloudflareValue.trim() || undefined
      : undefined)
  );
}

async function resolvePayPalMode(
  userId: string,
  mode?: PayPalMode
): Promise<PayPalMode> {
  if (mode === "sandbox" || mode === "live") return mode;
  const db = await getDb();
  const user = await db.query.users.findFirst({
    columns: { environment: true },
    where: eq(usersTable.id, userId),
  });
  return user?.environment ?? "sandbox";
}

export async function getPayPalCredentials(
  userId: string,
  mode?: PayPalMode,
  _storeId?: string
): Promise<PayPalCredentialConfig | undefined> {
  const selectedMode = await resolvePayPalMode(userId, mode);
  const keys = PAYPAL_ENV_KEYS[selectedMode];
  const [clientId, clientSecret] = await Promise.all([
    readEnvValue(keys.clientId),
    readEnvValue(keys.clientSecret),
  ]);
  if (!clientId || !clientSecret) return undefined;
  return {
    clientId,
    clientSecret,
    mode: selectedMode,
  };
}

export async function getStripeCredentials(
  userId: string,
  mode?: PayPalMode,
  _storeId?: string
): Promise<StripeCredentialConfig | undefined> {
  const selectedMode = await resolvePayPalMode(userId, mode);
  const keys = STRIPE_ENV_KEYS[selectedMode];
  const [secretKey, webhookSecret, publishableKey] = await Promise.all([
    readEnvValue(keys.secretKey),
    readEnvValue(keys.webhookSecret),
    readEnvValue(keys.publishableKey),
  ]);
  if (!secretKey) return undefined;
  return {
    secretKey,
    webhookSecret,
    publishableKey,
    mode: selectedMode,
  };
}

export async function getPayPalEnvStatus(mode: PayPalMode): Promise<{
  clientId: string | undefined;
  configuredEnvVars: string[];
  missingEnvVars: string[];
}> {
  const keys = PAYPAL_ENV_KEYS[mode];
  const [clientId, clientSecret] = await Promise.all([
    readEnvValue(keys.clientId),
    readEnvValue(keys.clientSecret),
  ]);
  const configured = [
    [keys.clientId, Boolean(clientId)],
    [keys.clientSecret, Boolean(clientSecret)],
  ] as const;
  return {
    clientId,
    configuredEnvVars: configured
      .filter(([, ok]) => ok)
      .map(([name]) => name),
    missingEnvVars: configured
      .filter(([, ok]) => !ok)
      .map(([name]) => name),
  };
}

export async function getStripeEnvStatus(mode: PayPalMode): Promise<{
  secretKeyConfigured: boolean;
  webhookSecretConfigured: boolean;
  publishableKeyConfigured: boolean;
  publishableKeyEnvVar: string;
  configuredEnvVars: string[];
  missingEnvVars: string[];
}> {
  const keys = STRIPE_ENV_KEYS[mode];
  const [secretKey, webhookSecret, publishableKey] = await Promise.all([
    readEnvValue(keys.secretKey),
    readEnvValue(keys.webhookSecret),
    readEnvValue(keys.publishableKey),
  ]);
  const configured = [
    [keys.secretKey, Boolean(secretKey)],
    [keys.webhookSecret, Boolean(webhookSecret)],
  ] as const;
  return {
    secretKeyConfigured: Boolean(secretKey),
    webhookSecretConfigured: Boolean(webhookSecret),
    publishableKeyConfigured: Boolean(publishableKey),
    publishableKeyEnvVar: keys.publishableKey,
    configuredEnvVars: configured
      .filter(([, ok]) => ok)
      .map(([name]) => name),
    missingEnvVars: configured
      .filter(([, ok]) => !ok)
      .map(([name]) => name),
  };
}
