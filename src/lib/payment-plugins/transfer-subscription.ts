import "server-only";

import {
  findFeatureRecordByDataValue,
  updateFeatureRecord,
} from "@/lib/feature-records";
import { getOrderLicense } from "@/lib/commerce-features";
import { updateOrder } from "@/lib/db";
import { calculateLicenseUpdatesExpireAt } from "@/lib/license-entitlements";
import {
  notifySubscriptionCreated,
  notifySubscriptionRenewed,
  notifySubscriptionUpdated,
} from "@/lib/notification-events";
import { sendStoreOrderPaymentEmail } from "@/lib/store-notification-emails";
import {
  activateSubscriptionTrialOrder,
  recordSubscriptionPaymentOrder,
} from "@/lib/subscription-orders";
import {
  getSubscriptionTrialEndDate,
  parseSubscriptionTrialDays,
} from "@/lib/subscription-trial.utils";
import {
  sendPurchaseConfirmationEmail,
  sendSubscriptionStatusEmail,
} from "@/lib/transactional-emails";
import type { FeatureRecord } from "@/lib/feature-records.types";
import type { Order, ProductIntervalUnit } from "@/lib/types";
import { getPlugin } from "./registry";
import { getPluginSettings } from "./settings";
import { daysUntil } from "./transfer-subscription.utils";

/**
 * Gives access for the trial days without payment. The trial's end is the first
 * period end, so the renewal reminders collect the first payment.
 */
export async function startTransferTrial(
  record: FeatureRecord,
  requestUrl: string,
) {
  const now = new Date().toISOString();
  const trialEndsAt = getSubscriptionTrialEndDate(
    now,
    parseSubscriptionTrialDays(record.data.trialDays),
  );
  const order = await activateSubscriptionTrialOrder({
    subscription: record,
    activatedAt: now,
  });
  if (!order) throw new Error("Could not start the free trial");
  const updated = await updateFeatureRecord(record.id, record.userId, {
    status: "trialing",
    data: {
      ...record.data,
      pendingOrderId: null,
      trialStartedAt: now,
      trialEndsAt: trialEndsAt || null,
      currentPeriodEnd: trialEndsAt || null,
      nextBillingAt: trialEndsAt || null,
      benefitsProvisionedAt: now,
    },
  });
  if (!updated) return;
  await notifySubscriptionCreated(updated.userId, updated);
  await sendSubscriptionStatusEmail({
    subscription: updated,
    status: "trialing",
    requestUrl,
  });
}

/**
 * Records one paid period of a transfer subscription. Returns false when the
 * order does not belong to one. Safe to call again after a failure.
 */
export async function completeTransferSubscriptionOrder(
  order: Order,
  requestUrl: string,
) {
  const plugin = getPlugin(order.gateway, "payment");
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
    // A trial already gave access; granting again would issue a second key.
    provisionBenefits: received === 0 && !record.data.benefitsProvisionedAt,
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
    record.environment,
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
  const firstPayment = received === 0 && !record.data.trialStartedAt;
  if (updated && firstPayment) {
    await notifySubscriptionCreated(
      updated.userId,
      updated,
      `subscription-created:${updated.id}`,
      { amount: recorded.amount, currency: recorded.currency },
    );
  } else if (updated) {
    await notifySubscriptionRenewed(updated.userId, updated, recorded);
  }
  if (updated && status !== record.status && !firstPayment) {
    await notifySubscriptionUpdated(
      updated.userId,
      updated,
      `subscription-status:${updated.id}:${status}:${updated.updatedAt}`,
    );
  }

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
