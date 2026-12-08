import "server-only";

import type { PaymentProviderPlugin } from "@paymug/plugin-sdk";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appMeta } from "@/db/schema";
import type { Order } from "@/lib/types";
import { getPluginConnection } from "./host";
import { getTransferReference } from "./transfer";
import { getOrderCharge } from "@/lib/currency.utils";

const RETRY_AFTER_MS = 5 * 60 * 1000;

function isAllowedImage(plugin: PaymentProviderPlugin, url: string) {
  const target = new URL(url);
  return (
    target.protocol === "https:" &&
    plugin.allowedHosts.includes(target.hostname)
  );
}

/**
 * The order's scan-to-pay image, saved so page refreshes do not ask again.
 * Returns undefined when there is none: the typed details still work.
 */
export async function getTransferQrCode(
  plugin: PaymentProviderPlugin,
  order: Order,
  settings: Record<string, string>,
): Promise<string | undefined> {
  if (!plugin.transfer?.qrCode) return undefined;
  const key = `transfer-qr:${order.id}`;
  // A change of bank details makes a saved code point at the old account.
  const fingerprint = JSON.stringify(settings);
  const db = await getDb();
  const row = await db.query.appMeta.findFirst({
    where: eq(appMeta.key, key),
  });
  if (row) {
    const saved = JSON.parse(row.value) as { fingerprint: string; url?: string };
    const fresh = Date.now() - Date.parse(row.updatedAt) < RETRY_AFTER_MS;
    if (saved.fingerprint === fingerprint && (saved.url || fresh)) {
      return saved.url;
    }
  }

  let url: string | undefined;
  try {
    const connection = await getPluginConnection(plugin.id, order.environment);
    if (!connection) return undefined;
    url = await plugin.transfer.qrCode(connection.context, settings, {
      ...getOrderCharge(order),
      reference: getTransferReference(order.id),
    });
    if (url && !isAllowedImage(plugin, url)) url = undefined;
  } catch (error) {
    console.error(`${plugin.name} QR code failed`, order.id, error);
  }
  const values = {
    value: JSON.stringify({ fingerprint, url }),
    updatedAt: new Date().toISOString(),
  };
  await db
    .insert(appMeta)
    .values({ key, ...values })
    .onConflictDoUpdate({ target: appMeta.key, set: values });
  return url;
}
