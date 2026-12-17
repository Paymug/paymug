import "server-only";

import { createHash } from "node:crypto";
import type { SubscriptionState } from "@paymug/plugin-sdk";
import { getOrderLicense } from "@/lib/commerce-features";
import { findOrderById, updateOrder } from "@/lib/db";
import { findFeatureRecord, updateFeatureRecord } from "@/lib/feature-records";
import type { FeatureRecord } from "@/lib/feature-records.types";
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
import { getPluginConnection } from "./host";

function readPluginSubscription(record: FeatureRecord) {
  const provider = record.data.pluginProvider;
  const reference = record.data.pluginSubscriptionRef;
  return typeof provider === "string" && typeof reference === "string"
    ? { provider, reference }
    : undefined;
}

async function connect(record: FeatureRecord) {
  const subscription = readPluginSubscription(record);
  if (!subscription) throw new Error("Subscription not found");
  const connection = await getPluginConnection(
    subscription.provider,
    record.environment,
  );
  if (!connection?.plugin.subscriptions) {
    throw new Error(
      `Payment provider "${subscription.provider}" is not available for subscriptions`,
    );
  }
  return {
    ...subscription,
    context: connection.context,
    api: connection.plugin.subscriptions,
  };
}

export async function changePluginSubscriptionState(
  record: FeatureRecord,
  action: "cancel" | "suspend" | "activate",
) {
  const { api, context, reference } = await connect(record);
  await api.changeState(context, reference, action);
}

/** Cents the buyer agreed to pay for their nth charge. */
export function expectedAmount(record: FeatureRecord, paymentNumber: number) {
  const periods = Number(record.data.discountPeriods || 0);
  const major =
    periods && paymentNumber <= periods
      ? record.data.introductoryAmount
      : record.data.amount;
  return Math.round(Number(major || 0) * 100);
}

function nextStatus(
  record: FeatureRecord,
  state: SubscriptionState,
  trialing: boolean,
) {
  if (state.status === "pending") return record.status;
  if (state.status === "active" && trialing) return "trialing";
  return state.status;
}

/**
 * The first charge pays the order made at checkout. Every later charge gets an
 * order id derived from the payment, so a repeated webhook finds it again.
 */
async function orderIdForCharge(
  record: FeatureRecord,
  charge: SubscriptionState["payments"][number],
  isFirst: boolean,
) {
  const initialId = record.data.orderId;
  if (isFirst && typeof initialId === "string") {
    const initial = await findOrderById(initialId);
    const trialDays = parseSubscriptionTrialDays(record.data.trialDays);
    if (initial?.status === "pending") {
      await updateOrder(initial.id, {
        status: "paid",
        amount: charge.amount,
        paidAt: charge.paidAt,
      });
      return initial.id;
    }
    if (initial && trialDays === 0) return initial.id;
  }
  const hash = createHash("sha256").update(charge.id).digest("hex");
  return `sub-${record.id}-${hash.slice(0, 24)}`;
}

/**
 * Reads the subscription from the provider and records what is new:
 * trial start, charges and status. Safe to call again and again.
 */
export async function syncPluginSubscription(
  recordId: string,
  requestUrl: string,
  { recordCharges = true }: { recordCharges?: boolean } = {},
) {
  let record = await findFeatureRecord(recordId);
  if (!record || record.feature !== "subscriptions") {
    throw new Error("Subscription not found");
  }
  const previousStatus = record.status;
  const { api, context, provider, reference } = await connect(record);
  const state = await api.getSubscription(context, reference);
  if (state.recordId !== record.id) {
    throw new Error("Subscription reference mismatch");
  }

  const save = async (data: FeatureRecord["data"], status?: string) => {
    record =
      (await updateFeatureRecord(record!.id, record!.userId, {
        ...(status ? { status } : {}),
        data: { ...record!.data, ...data },
      })) || record!;
  };

  const known = Array.isArray(record.data.pluginPaymentIds)
    ? record.data.pluginPaymentIds.filter(
        (value): value is string => typeof value === "string",
      )
    : [];
  const charges = (recordCharges ? state.payments : [])
    .filter((payment) => payment.amount > 0 && !known.includes(payment.id))
    .sort((a, b) => a.paidAt.localeCompare(b.paidAt));

  const now = new Date().toISOString();
  const trialDays = parseSubscriptionTrialDays(record.data.trialDays);
  const trialStartedAt =
    typeof record.data.trialStartedAt === "string"
      ? record.data.trialStartedAt
      : state.status === "active" && trialDays > 0
        ? now
        : undefined;
  const trialEndsAt = trialStartedAt
    ? getSubscriptionTrialEndDate(trialStartedAt, trialDays)
    : undefined;
  const trialing = Boolean(
    state.status === "active" &&
      !charges.length &&
      Number(record.data.paymentsReceived || 0) === 0 &&
      trialEndsAt &&
      trialEndsAt > now,
  );
  if (trialStartedAt) {
    await save({ trialStartedAt, trialEndsAt: trialEndsAt || null });
  }
  if (trialing && !record.data.benefitsProvisionedAt) {
    const order = await activateSubscriptionTrialOrder({
      subscription: record,
      activatedAt: now,
    });
    if (order) {
      await save({ benefitsProvisionedAt: now });
      await notifySubscriptionCreated(record.userId, record);
    }
  }

  for (const charge of charges) {
    const received = Number(record.data.paymentsReceived || 0);
    const currency = String(record.data.currency || "");
    if (
      charge.currency.toUpperCase() !== currency.toUpperCase() ||
      charge.amount !== expectedAmount(record, received + 1)
    ) {
      console.error(`${provider} subscription charge does not match`, {
        recordId: record.id,
        paymentId: charge.id,
      });
      continue;
    }
    const order = await recordSubscriptionPaymentOrder({
      subscription: record,
      gateway: provider,
      orderId: await orderIdForCharge(record, charge, received === 0),
      paymentId: charge.id,
      paidAt: charge.paidAt,
      amount: charge.amount / 100,
      currency,
      isRenewal: received > 0,
      paymentNumber: received + 1,
      provisionBenefits: !record.data.benefitsProvisionedAt,
    });
    if (!order) throw new Error("Could not record subscription payment");
    known.push(charge.id);
    await save({
      pluginPaymentIds: known.slice(-50),
      paymentsReceived: received + 1,
      benefitsProvisionedAt: record.data.benefitsProvisionedAt || charge.paidAt,
      lastPaymentId: charge.id,
      lastPaymentAt: charge.paidAt,
      lastPaymentAmount: charge.amount / 100,
      lastPaymentCurrency: currency,
    });
    // After a trial, "New subscription" was already told: this is a payment.
    if (received === 0 && !record.data.trialStartedAt) {
      await notifySubscriptionCreated(
        record.userId,
        record,
        `subscription-created:${record.id}`,
        { amount: order.amount, currency: order.currency },
      );
    } else {
      await notifySubscriptionRenewed(record.userId, record, order);
    }
    await sendStoreOrderPaymentEmail({ order });
    const license = await getOrderLicense(order.userId, order.id);
    await sendPurchaseConfirmationEmail({
      order,
      deliveryContent: order.deliveryContent,
      licenseKey: license?.title,
      license,
      requestUrl,
    });
  }

  const status = nextStatus(record, state, trialing);
  if (status !== previousStatus) {
    await save({}, status);
    // Starting is already told by "New subscription".
    const started =
      previousStatus === "pending" &&
      (status === "active" || status === "trialing");
    if (!started) {
      await notifySubscriptionUpdated(
        record.userId,
        record,
        `subscription-status:${record.id}:${status}:${record.updatedAt}`,
      );
    }
    await sendSubscriptionStatusEmail({
      subscription: record,
      status,
      requestUrl,
    });
  }
  return record;
}
