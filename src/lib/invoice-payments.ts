import "server-only";

import { createPayPalOrder } from "@paymug/plugin-paypal/api";
import { createStripeCheckoutSession } from "@paymug/plugin-stripe/api";
import { getCheckoutDisplay } from "./checkout-display";
import { getCurrencyRates } from "./currencies";
import { createOrder, findOrderById, findProductById, updateOrder } from "./db";
import { formatMoney } from "./format";
import {
  getInvoiceCharge,
  listInvoiceConversions,
} from "./invoice-charge.utils";
import { invoiceOrderCustomKey, invoiceOrderPrefix } from "./invoice-order.utils";
import type {
  InvoiceCheckout,
  InvoicePaymentInstructions,
  InvoicePaymentMethod,
  PayableInvoiceMethod,
} from "./invoice-payments.types";
import type { ManualInvoice } from "./manual-invoices.types";
import { getPayPalCredentials, getStripeCredentials } from "./payment-credentials";
import { getStorePaymentMethods } from "./payment-methods";
import {
  getPluginConnection,
  getPluginWebhookPath,
  isPluginReady,
} from "./payment-plugins/host";
import { getPlugin } from "./payment-plugins/registry";
import { chargeFields } from "./payment-plugins/charge";
import { getPluginSettings } from "./payment-plugins/settings";
import { getTransferReference } from "./payment-plugins/transfer";
import { getRuntimeAbsoluteUrl } from "./runtime-env";
import { modePath } from "./store-mode.utils";
import { getStoreById } from "./stores";
import type { Order } from "./types";
import { uid } from "./utils";

type Scope = Pick<ManualInvoice, "userId" | "storeId" | "environment">;

/** The store's payment methods that are set up. */
export async function listStoreInvoiceMethods({
  userId,
  storeId,
  environment,
}: Scope): Promise<InvoicePaymentMethod[]> {
  const store = await getStoreById(storeId, userId, environment);
  if (!store) return [];
  const methods = await Promise.all(
    (await getStorePaymentMethods(store)).map(async (id) => {
      const plugin = getPlugin(id, "payment");
      if (!plugin) return undefined;
      const ready =
        id === "paypal"
          ? await getPayPalCredentials(userId, environment, storeId)
          : id === "stripe"
            ? await getStripeCredentials(userId, environment, storeId)
            : await isPluginReady(id, environment, storeId, "payment");
      if (!ready) return undefined;
      // PayPal's choice is for subscriptions, which invoices never are.
      const display =
        id === "paypal"
          ? undefined
          : await getCheckoutDisplay(storeId, id, environment);
      if (plugin.builtIn) return { id, name: plugin.name, display };
      const settings = await getPluginSettings(plugin, storeId, environment);
      return {
        id,
        display,
        name: plugin.checkoutName || plugin.name,
        currencies:
          plugin.currencies ??
          (settings.currency ? [settings.currency.toUpperCase()] : undefined),
        details: plugin.transfer
          ?.details(settings)
          .map(({ label, value }): [string, string] => [label, value]),
      };
    }),
  );
  return methods.filter((method) => method !== undefined);
}

/** Rates the editor and the checkout convert with. */
export async function getInvoiceRates({ userId, storeId, environment }: Scope) {
  const store = await getStoreById(storeId, userId, environment);
  return {
    rates: await getCurrencyRates(storeId, environment),
    storeCurrency: (store?.currency || "USD").toUpperCase(),
  };
}

/** Methods that can collect this invoice, the seller's choice first. */
export async function listInvoiceMethods(
  invoice: ManualInvoice,
): Promise<PayableInvoiceMethod[]> {
  if (invoice.total <= 0) return [];
  const [methods, { rates, storeCurrency }] = await Promise.all([
    listStoreInvoiceMethods(invoice),
    getInvoiceRates(invoice),
  ]);
  const conversions = listInvoiceConversions(
    invoice.currency,
    rates,
    storeCurrency,
  );
  return methods
    .flatMap((method) => {
      const charge = getInvoiceCharge(
        invoice.total,
        invoice.currency,
        method.currencies,
        conversions,
      );
      const plugin = getPlugin(method.id, "payment");
      const refused =
        charge &&
        plugin &&
        !plugin.builtIn &&
        plugin.checkAmount?.(charge.amount, charge.currency);
      return charge && !refused ? [{ ...method, charge }] : [];
    })
    .sort(
      (a, b) =>
        Number(b.id === invoice.paymentMethod) -
        Number(a.id === invoice.paymentMethod),
    );
}

async function createInvoiceOrder(
  invoice: ManualInvoice,
  { id: gateway, charge }: PayableInvoiceMethod,
  id: string,
): Promise<Order> {
  // Orders must point at a product. Nothing of it is delivered.
  let productId: string | undefined;
  for (const line of invoice.lines) {
    if (await findProductById(line.productId)) {
      productId = line.productId;
      break;
    }
  }
  if (!productId) {
    throw new Error("The products on this invoice no longer exist");
  }
  return createOrder({
    id,
    userId: invoice.userId,
    storeId: invoice.storeId,
    productId,
    productName: `Invoice ${invoice.number}`,
    productPrice: invoice.total,
    productFiles: [],
    amount: invoice.total,
    currency: invoice.currency,
    ...chargeFields(charge),
    status: "pending",
    customerEmail: invoice.customerEmail,
    customerName: invoice.customerName || undefined,
    custom: { [invoiceOrderCustomKey]: invoice.id },
    discountAmount: 0,
    transactionFeeAmount: 0,
    environment: invoice.environment,
    gateway,
    createdAt: new Date().toISOString(),
    githubAccessStatus: "not_required",
    githubAccessManaged: false,
  });
}

/**
 * A transfer keeps one order, so the printed reference stays valid. A new total
 * or rate needs a new one.
 */
async function ensureTransferOrder(
  invoice: ManualInvoice,
  method: PayableInvoiceMethod,
) {
  const { charge } = method;
  const id = `${invoiceOrderPrefix}${invoice.id}-${method.id}-${invoice.total}-${charge.currency}${charge.amount}`;
  const existing = await findOrderById(id);
  if (!existing) return createInvoiceOrder(invoice, method, id);
  if (existing.customerEmail !== invoice.customerEmail) {
    return (await updateOrder(id, {
      customerEmail: invoice.customerEmail,
      customerName: invoice.customerName || undefined,
    }))!;
  }
  return existing;
}

export async function startInvoicePayment(
  invoice: ManualInvoice,
  method: string,
  requestUrl: string,
): Promise<InvoiceCheckout> {
  if (invoice.status === "paid") throw new Error("This invoice is already paid");
  if (!invoice.customerEmail) throw new Error("This invoice has no customer yet");
  const chosen = (await listInvoiceMethods(invoice)).find(
    (item) => item.id === method,
  );
  if (!chosen) throw new Error("This payment method is not available");
  const { userId, storeId, environment, total, currency } = invoice;
  const absolute = (path: string) => getRuntimeAbsoluteUrl(path, requestUrl);
  const cancelUrl = await absolute(
    modePath(environment, `/invoices/${invoice.id}`),
  );
  const successUrl = (orderId: string) =>
    absolute(`/checkout/success?orderId=${encodeURIComponent(orderId)}`);
  const plugin = getPlugin(method, "payment")!;

  if (!plugin.builtIn && plugin.transfer) {
    const order = await ensureTransferOrder(invoice, chosen);
    return { checkoutUrl: await successUrl(order.id) };
  }
  const newOrder = () =>
    createInvoiceOrder(invoice, chosen, `${invoiceOrderPrefix}${uid()}`);
  const productName = `Invoice ${invoice.number}`;

  if (method === "stripe") {
    const credentials = await getStripeCredentials(userId, environment, storeId);
    if (!credentials) throw new Error("Stripe is not set up");
    const order = await newOrder();
    const session = await createStripeCheckoutSession({
      secretKey: credentials.secretKey,
      mode: credentials.mode,
      orderId: order.id,
      productName,
      amountCents: total,
      currency,
      customerEmail: invoice.customerEmail,
      successUrl: await absolute(
        `/api/payments/stripe/complete?orderId=${encodeURIComponent(order.id)}&session_id={CHECKOUT_SESSION_ID}`,
      ),
      cancelUrl,
    });
    if (!session.url) throw new Error("Stripe did not return a Checkout URL");
    await updateOrder(order.id, { stripeCheckoutSessionId: session.id });
    return { orderId: order.id, checkoutUrl: session.url };
  }

  if (method === "paypal") {
    const credentials = await getPayPalCredentials(userId, environment, storeId);
    if (!credentials) throw new Error("PayPal is not set up");
    const order = await newOrder();
    const paypal = (await createPayPalOrder({
      clientId: credentials.clientId,
      clientSecret: credentials.clientSecret,
      mode: credentials.mode,
      amountCents: total,
      currency,
      productName,
      customId: order.id,
      returnUrl: await successUrl(order.id),
      cancelUrl,
    })) as { id: string; links?: { rel: string; href: string }[] };
    const approve = paypal.links?.find(
      (link) => link.rel === "approve" || link.rel === "payer-action",
    );
    if (!approve) throw new Error("PayPal did not return a payment page");
    await updateOrder(order.id, { paypalOrderId: paypal.id });
    return { orderId: order.id, checkoutUrl: approve.href };
  }

  const connection = await getPluginConnection(method, environment);
  if (!connection?.plugin.createCheckout) {
    throw new Error("This payment method is not set up");
  }
  const order = await newOrder();
  const doneUrl = await successUrl(order.id);
  const session = await connection.plugin.createCheckout(connection.context, {
    orderId: order.id,
    productName,
    amount: chosen.charge.amount,
    currency: chosen.charge.currency,
    customerEmail: invoice.customerEmail,
    customerName: invoice.customerName || undefined,
    successUrl: doneUrl,
    cancelUrl,
    webhookUrl: await absolute(
      getPluginWebhookPath(method, userId, environment),
    ),
  });
  if (session.paymentId) {
    await updateOrder(order.id, { providerPaymentId: session.paymentId });
  }
  return {
    orderId: order.id,
    checkoutUrl: session.url,
    fields: session.fields,
    embed: session.embed && { ...session.embed, successUrl: doneUrl },
  };
}

/** What a printed or downloaded invoice says about paying it. */
export async function getInvoicePaymentInstructions(
  invoice: ManualInvoice,
  invoiceUrl: string,
): Promise<InvoicePaymentInstructions | undefined> {
  if (invoice.status === "paid") return undefined;
  const [method] = await listInvoiceMethods(invoice);
  if (!method) return undefined;
  const plugin = getPlugin(method.id, "payment");
  if (plugin && !plugin.builtIn && plugin.transfer && invoice.customerEmail) {
    const settings = await getPluginSettings(
      plugin,
      invoice.storeId,
      invoice.environment,
    );
    const order = await ensureTransferOrder(invoice, method);
    return {
      title: `Pay by ${method.name}`,
      rows: [
        ["Amount", formatMoney(method.charge.amount, method.charge.currency)],
        ...plugin.transfer
          .details(settings)
          .map(({ label, value }): [string, string] => [label, value]),
        ["Payment reference (required)", getTransferReference(order.id)],
      ],
    };
  }
  return {
    title: `Pay with ${method.name}`,
    rows: [["Open and pay", invoiceUrl]],
  };
}
