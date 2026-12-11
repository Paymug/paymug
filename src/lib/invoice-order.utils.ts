/** Orders that collect money for a hand-made invoice, and deliver nothing. */
export const invoiceOrderPrefix = "inv-";
export const invoiceOrderCustomKey = "invoice_id";

export const isInvoiceOrder = (order: { id: string }) =>
  order.id.startsWith(invoiceOrderPrefix);
