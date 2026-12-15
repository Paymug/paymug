import "server-only";

import type {
  PaymentOrderKey,
  PaymentWebhookEvent,
} from "@paymug/plugin-sdk";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { completeCommerceFeatures, getOrderLicense } from "@/lib/commerce-features";
import { findOrderById, findProductForOrder, updateOrder } from "@/lib/db";
import { grantGitHubOrderAccess } from "@/lib/github-access";
import { notifyPaymentReceived } from "@/lib/notification-events";
import {
  formatPaymentFailureDetails,
  getPaymentFailureMessage,
} from "@/lib/payment-failure.utils";
import { isSubscriptionProduct } from "@/lib/product-billing";
import { sendStoreOrderPaymentEmail } from "@/lib/store-notification-emails";
import { sendPurchaseConfirmationEmail } from "@/lib/transactional-emails";
import type { PluginOrderScope } from "./order.types";
import { getGatewayName } from "./registry";
import { completeTransferSubscriptionOrder } from "./transfer-subscription";
import { getOrderCharge } from "@/lib/currency.utils";

async function findOrderIdByPayment(paymentId: string) {
  const db = await getDb();
  const row = await db.query.orders.findFirst({
    where: eq(orders.providerPaymentId, paymentId),
    columns: { id: true },
  });
  return row?.id;
}

async function findPluginOrder(key: PaymentOrderKey, scope: PluginOrderScope) {
  const orderId =
    key.orderId ?? (await findOrderIdByPayment(key.providerPaymentId));
  const order = orderId ? await findOrderById(orderId) : undefined;
  return order &&
    order.gateway === scope.provider &&
    order.userId === scope.userId &&
    order.environment === scope.environment
    ? order
    : undefined;
}

/** The only place a plugin's one-time payment marks an order as paid. */
export async function completePluginOrder(
  event: Extract<PaymentWebhookEvent, { type: "paid" }>,
  scope: PluginOrderScope,
  requestUrl: string,
) {
  const order = await findPluginOrder(event, scope);
  if (!order) {
    // The seller's account also takes payments that are not from this store.
    // Failing these would make the provider switch the webhook off.
    if (event.providerPaymentId) return;
    throw new Error("Order not found");
  }
  const charge = getOrderCharge(order);
  const paidInFull =
    event.amount === charge.amount &&
    event.currency.toUpperCase() === charge.currency;
  if (
    order.status !== "refunded" &&
    paidInFull &&
    (await completeTransferSubscriptionOrder(order, requestUrl))
  ) {
    return order;
  }
  if (order.status === "paid") {
    if (
      order.githubUsername &&
      (order.githubAccessStatus === "pending" ||
        order.githubAccessStatus === "error")
    ) {
      await grantGitHubOrderAccess(order, await findProductForOrder(order));
    }
    return order;
  }
  if (order.status === "refunded") return order;
  const product = await findProductForOrder(order);
  // Subscription charges are recorded by syncPluginSubscription.
  if (product && isSubscriptionProduct(product)) return order;
  if (!paidInFull) {
    throw new Error("Payment amount mismatch");
  }
  const updated = await updateOrder(order.id, {
    status: "paid",
    paidAt: new Date().toISOString(),
    customerName: event.customerName || order.customerName,
    paymentFailureDetails: null,
  });
  if (!updated) throw new Error("Could not update order");
  await completeCommerceFeatures(updated, product);
  const license = await getOrderLicense(updated.userId, updated.id);
  await notifyPaymentReceived(updated);
  await sendStoreOrderPaymentEmail({ order: updated });
  await sendPurchaseConfirmationEmail({
    order: updated,
    deliveryContent: product?.deliveryContent,
    licenseKey: license?.title,
    license,
    requestUrl,
  });
  return updated;
}

export async function failPluginOrder(
  event: Extract<PaymentWebhookEvent, { type: "failed" }>,
  scope: PluginOrderScope,
) {
  const order = await findPluginOrder(event, scope);
  if (!order || order.status === "paid" || order.status === "refunded") {
    return order;
  }
  return updateOrder(order.id, {
    status: "failed",
    paymentFailureDetails: formatPaymentFailureDetails(
      getGatewayName(scope.provider),
      getPaymentFailureMessage(event.details) || event.message,
      event.details,
    ),
  });
}
