import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { featureRecords } from "@/db/schema";
import { normalizeCheckoutCustomData } from "@/lib/checkout-custom-data";
import { findProductById } from "@/lib/db";
import { findFeatureRecord, updateFeatureRecord } from "@/lib/feature-records";
import type { FeatureRecord } from "@/lib/feature-records.types";
import { notifySubscriptionUpdated } from "@/lib/notification-events";
import { effectiveProduct } from "@/lib/product-variants";
import { getRuntimeAbsoluteUrl } from "@/lib/runtime-env";
import { createPendingSubscriptionOrder } from "@/lib/subscription-orders";
import { buildTransferRenewalEmail } from "@/lib/transactional-email-templates";
import { sendStoreEmail } from "@/lib/transactional-emails";
import { getPlugin } from "./registry";
import { getPluginSettings, missingPluginSettings } from "./settings";
import { expectedAmount } from "./subscription";
import { daysUntil } from "./transfer-subscription.utils";
import { getOrderCharge } from "@/lib/currency.utils";

const MAX_EMAILS_PER_RUN = 50;

function text(value: unknown) {
  return typeof value === "string" && value ? value : undefined;
}

/** Active and trial transfer subscriptions ending within the longest reminder window. */
async function listEndingSubscriptions(now: Date) {
  const horizon = new Date(now.getTime() + 61 * 24 * 60 * 60 * 1000);
  const db = await getDb();
  return db
    .select({ id: featureRecords.id })
    .from(featureRecords)
    .where(
      and(
        eq(featureRecords.feature, "subscriptions"),
        inArray(featureRecords.status, ["active", "trialing"]),
        sql`json_extract(${featureRecords.data}, '$.transferRenewal') = 1`,
        sql`json_extract(${featureRecords.data}, '$.currentPeriodEnd') <= ${horizon.toISOString()}`,
      ),
    )
    .orderBy(sql`json_extract(${featureRecords.data}, '$.currentPeriodEnd')`);
}

/** The pending order the buyer pays to get the next period. */
async function ensureRenewalOrder(record: FeatureRecord, gateway: string) {
  const paymentNumber = Number(record.data.paymentsReceived || 0) + 1;
  const orderId = `sub-${record.id}-r${paymentNumber}`;
  const loaded = await findProductById(String(record.data.productId || ""));
  if (!loaded || !record.subtitle) return undefined;
  const custom = normalizeCheckoutCustomData(record.data.custom);
  const product = effectiveProduct(loaded, custom);
  const periods = Number(record.data.discountPeriods || 0);
  const discounted =
    Boolean(record.data.discountCode) &&
    (periods === 0 || paymentNumber <= periods);
  const order = await createPendingSubscriptionOrder({
    orderId,
    product: {
      ...product,
      currency: String(record.data.currency || product.currency),
    },
    productPrice: Number(record.data.productPrice || product.price),
    amount: expectedAmount(record, paymentNumber),
    customerEmail: record.subtitle,
    customerName: text(record.data.customerName),
    custom,
    discountCode: text(record.data.discountCode),
    discountAmount: discounted ? Number(record.data.discountAmount || 0) : 0,
    transactionFeeAmount: Number(
      (discounted
        ? record.data.transactionFeeAmount
        : record.data.regularTransactionFeeAmount) || 0,
    ),
    affiliateId: text(record.data.affiliateId),
    environment: record.environment,
    githubUsername: text(record.data.githubUsername),
    gateway,
  });
  await updateFeatureRecord(record.id, record.userId, {
    data: { ...record.data, pendingOrderId: order.id },
  });
  return order;
}

/** Emails the pay link when a reminder day is reached. */
async function remind(record: FeatureRecord, requestUrl: string, now: Date) {
  const plugin = getPlugin(String(record.data.pluginProvider || ""), "payment");
  const renewals = plugin?.transfer?.renewals;
  const endsAt = text(record.data.currentPeriodEnd);
  if (!plugin || !renewals || !endsAt) return false;

  const daysLeft = daysUntil(endsAt, now);
  if (daysLeft < 0) {
    const expired = await updateFeatureRecord(record.id, record.userId, {
      status: "expired",
    });
    if (expired) {
      await notifySubscriptionUpdated(
        expired.userId,
        expired,
        `subscription-status:${expired.id}:expired:${endsAt}`,
      );
    }
    return false;
  }

  const storeId = String(record.data.storeId || "");
  const settings = await getPluginSettings(plugin, storeId, record.environment);
  const sent = Array.isArray(record.data.remindersSent)
    ? record.data.remindersSent.map(Number)
    : [];
  // Several may be due after a pause; one email covers them all.
  const due = renewals
    .reminderDays(settings)
    .filter((day) => day >= daysLeft && !sent.includes(day));
  if (!due.length || missingPluginSettings(plugin, settings).length) {
    return false;
  }

  const order = await ensureRenewalOrder(record, plugin.id);
  if (!order || order.status !== "pending") return false;
  // The rate for this plugin's currency was removed: nothing to pay with.
  if (
    !plugin.builtIn &&
    plugin.currencies &&
    !plugin.currencies.includes(getOrderCharge(order).currency)
  ) {
    return false;
  }
  const payUrl = await getRuntimeAbsoluteUrl(
    `/checkout/success?orderId=${encodeURIComponent(order.id)}`,
    requestUrl,
  );
  const delivered = await sendStoreEmail(record.userId, storeId, record.environment, (store) =>
    buildTransferRenewalEmail({
      to: order.customerEmail,
      storeName: store.name,
      storeLogo: store.logo,
      planName: record.title,
      ...getOrderCharge(order),
      endsAt,
      lastDay: daysLeft === 0,
      trial: record.status === "trialing",
      payUrl,
    }),
  );
  // Not saved when sending fails, so the next run tries again.
  if (!delivered) return false;
  const current = await findFeatureRecord(record.id, record.userId);
  if (current) {
    await updateFeatureRecord(current.id, current.userId, {
      data: { ...current.data, remindersSent: [...sent, ...due] },
    });
  }
  return true;
}

export async function processTransferRenewals(
  requestUrl: string,
  now = new Date(),
) {
  const result = { sent: 0, failed: 0 };
  for (const { id } of await listEndingSubscriptions(now)) {
    if (result.sent >= MAX_EMAILS_PER_RUN) break;
    try {
      const record = await findFeatureRecord(id);
      if (record && (await remind(record, requestUrl, now))) result.sent += 1;
    } catch (error) {
      console.error("Transfer renewal reminder failed", id, error);
      result.failed += 1;
    }
  }
  return result;
}
