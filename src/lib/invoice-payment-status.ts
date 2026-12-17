import "server-only";

import { invoiceOrderCustomKey } from "./invoice-order.utils";
import { findManualInvoice, updateManualInvoice } from "./manual-invoices";
import type { Order } from "./types";

/** Called whenever an invoice's order becomes paid, whichever way it was paid. */
export async function markInvoicePaidByOrder(order: Order) {
  const id = order.custom[invoiceOrderCustomKey];
  const invoice = id ? await findManualInvoice(id, order.userId) : undefined;
  if (!invoice || invoice.status === "paid") return;
  // An older, smaller payment must not settle an invoice edited since.
  if (
    order.currency.toUpperCase() !== invoice.currency ||
    order.amount < invoice.total
  ) {
    console.warn(`Payment ${order.id} does not cover invoice ${invoice.number}`);
    return;
  }
  await updateManualInvoice(invoice, {
    status: "paid",
    paidWith: {
      gateway: order.gateway,
      reference:
        order.paypalCaptureId ||
        order.stripePaymentIntentId ||
        order.paypalOrderId ||
        order.providerPaymentId ||
        "",
    },
  });
}
