import "server-only";

import {
  findFeatureRecordByDataValue,
  updateFeatureRecord,
} from "@/lib/feature-records";
import { getOrderLicense } from "@/lib/commerce-features";
import { updateOrder } from "@/lib/db";
import { calculateLicenseUpdatesExpireAt } from "@/lib/license-entitlements";
import {
  notifyPaymentReceived,
  notifySubscriptionUpdated,
} from "@/lib/notification-events";
import { sendStoreOrderPaymentEmail } from "@/lib/store-notification-emails";
import { recordSubscriptionPaymentOrder } from "@/lib/subscription-orders";
import { sendPurchaseConfirmationEmail } from "@/lib/transactional-emails";
import type { Order, ProductIntervalUnit } from "@/lib/types";
import { getPaymentPlugin } from "./registry";
import { getPluginSettings } from "./settings";
import { daysUntil } from "./transfer-subscription.utils";

/**
 * Records one paid period of a transfer subscription. Returns false when the
 * order does not belong to one. Safe to call again after a failure.
 */
export async function completeTransferSubscriptionOrder(
  order: Order,
  requestUrl: string,
) {
  const plugin = getPaymentPlugin(order.gateway);
  if (!plugin?.transfer?.renewals) return false;
  const record = await findFeatureRecordByDataValue(
    "subscriptions",
    "pendingOrderId",
    order.id,
    order.environment,
    order.userId,
  );
  if (!record || record.data.pluginProvider !== plugin.id) return false;

  const paidAt = order.paidAt || new Date().toISOString();
  const paid =
    order.status === "paid"
      ? order
      : await updateOrder(order.id, {
          status: "paid",
          paidAt,
          paymentFailureDetails: null,
        });
  if (!paid) throw new Error("Could not update order");

  const received = Number(record.data.paymentsReceived || 0);
  const recorded = await recordSubscriptionPaymentOrder({
    subscription: record,
    gateway: plugin.id,
    orderId: paid.id,
    paymentId: paid.id,
    paidAt,
    amount: paid.amount / 100,
    currency: paid.currency,
    isRenewal: received > 0,
    paymentNumber: received + 1,
    provisionBenefits: received === 0,
  });
  if (!recorded) throw new Error("Could not record subscription payment");

  // Paying early adds to the running period; paying late starts from today.
  const currentEnd = String(record.data.currentPeriodEnd || "");
  const periodEnd = calculateLicenseUpdatesExpireAt(
    currentEnd > paidAt ? currentEnd : paidAt,
    record.data.intervalUnit as ProductIntervalUnit,
    Number(record.data.intervalCount || 1),
  );
  const settings = await getPluginSettings(
    plugin,
    String(record.data.storeId || ""),
  );
  const daysLeft = daysUntil(periodEnd);
  // A cancelled subscription still gets the period just paid, with no reminders.
  const status = record.status === "cancelled" ? "cancelled" : "active";
  const updated = await updateFeatureRecord(record.id, record.userId, {
    status,
    data: {
      ...record.data,
      pendingOrderId: null,
      paymentsReceived: received + 1,
      currentPeriodEnd: periodEnd,
      nextBillingAt: periodEnd,
      // Reminders longer than the period itself would fire right away.
      remindersSent: plugin.transfer.renewals
        .reminderDays(settings)
        .filter((day) => day >= daysLeft),
      benefitsProvisionedAt: record.data.benefitsProvisionedAt || paidAt,
      lastPaymentAt: paidAt,
      lastPaymentAmount: paid.amount / 100,
      lastPaymentCurrency: paid.currency,
    },
  });
  if (updated && status !== record.status) {
    await notifySubscriptionUpdated(
      updated.userId,
      updated,
      `subscription-status:${updated.id}:${status}:${updated.updatedAt}`,
    );
  }

  await notifyPaymentReceived(recorded);
  await sendStoreOrderPaymentEmail({ order: recorded });
  const license = await getOrderLicense(recorded.userId, recorded.id);
  await sendPurchaseConfirmationEmail({
    order: recorded,
    deliveryContent: recorded.deliveryContent,
    licenseKey: license?.title,
    license,
    requestUrl,
  });
  return true;
}
