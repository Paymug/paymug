import "server-only";

import { headers } from "next/headers";
import { getCheckoutDisplays } from "@/lib/checkout-display";
import { findProductById } from "@/lib/db";
import { isInvoiceOrder } from "@/lib/invoice-order.utils";
import { getPayPalCredentials, getStripeCredentials } from "@/lib/payment-credentials";
import { listCheckoutMethods } from "@/lib/payment-methods";
import { getProviderFees } from "@/lib/payment-fees";
import { listCheckoutPlugins } from "@/lib/payment-plugins/checkout";
import { calculateFee } from "@/lib/product-pricing";
import { isSubscriptionProduct } from "@/lib/product-billing";
import { effectiveProduct } from "@/lib/product-variants";
import { getStoreById } from "@/lib/stores";
import type { Order } from "@/lib/types";
import type { PaymentSwitch } from "./PaymentSwitcher.types";

/** What an unpaid order can be paid with instead. */
export async function getPaymentSwitch(
  order: Order,
): Promise<PaymentSwitch | undefined> {
  // A renewal belongs to a running subscription: paying it another way would
  // start a second one.
  // An invoice offers its other methods on the invoice itself.
  if (order.id.startsWith("sub-") || isInvoiceOrder(order)) return undefined;
  const loaded = await findProductById(order.productId);
  const product = loaded && effectiveProduct(loaded, order.custom);
  if (!product || product.status !== "published") return undefined;
  const store = await getStoreById(product.storeId, product.userId, product.environment);
  if (!store || product.environment !== order.environment) return undefined;

  const methods = await listCheckoutMethods(product, store, await headers());
  const credentials = [product.userId, product.environment, product.storeId] as const;
  const fees = await getProviderFees(store.id, methods, product.environment);
  // The order's amount holds the first method's fee; each has its own.
  const net = order.amount - order.transactionFeeAmount;
  const [paypal, stripe, plugins] = await Promise.all([
    methods.includes("paypal") ? getPayPalCredentials(...credentials) : undefined,
    methods.includes("stripe") ? getStripeCredentials(...credentials) : undefined,
    listCheckoutPlugins(
      methods,
      product,
      (method) => net + calculateFee(net, product, fees[method]),
    ),
  ]);

  return {
    current: order.gateway,
    paypalClientId: paypal?.clientId,
    stripe: Boolean(stripe),
    plugins,
    displays: await getCheckoutDisplays(store.id, methods, product.environment),
    subscription: isSubscriptionProduct(product),
    mode: order.environment,
    currency: product.currency,
    checkout: {
      productId: product.id,
      customAmount: product.customAmountEnabled ? order.productPrice : undefined,
      custom: order.custom,
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      discountCode: order.discountCode,
    },
  };
}
