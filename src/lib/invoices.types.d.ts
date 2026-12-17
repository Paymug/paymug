import type {
  InvoicePaymentInstructions,
  PayableInvoiceMethod,
} from "./invoice-payments.types";
import type { OrderGateway, OrderStatus } from "./types";

/** A guest holds the link of an unpaid invoice and is not signed in. */
export type InvoiceViewerRole = "merchant" | "customer" | "guest";

export interface InvoiceItem {
  description: string;
  quantity: number;
  /** In cents. Omitted when a per-unit price cannot be stated exactly. */
  unitAmount?: number;
  /** In cents. Omitted when the line is covered by another line's amount. */
  amount?: number;
}

export interface Invoice {
  /** The order id, or the record id of a hand-made invoice. */
  id: string;
  number: string;
  status: OrderStatus;
  issuedAt: string;
  paidAt?: string;
  storeName: string;
  storeLogoImageUrl?: string;
  customerName: string;
  customerEmail: string;
  items: InvoiceItem[];
  currency: string;
  /** Sum of the items before discount, in cents. */
  subtotal: number;
  discountCode?: string;
  discountAmount: number;
  transactionFeeAmount: number;
  /** Gap between the charged total and the lines above (tax, trial, proration). */
  adjustmentAmount: number;
  total: number;
  gateway: OrderGateway;
  /** Display name of the gateway. */
  gatewayName?: string;
  environment: "sandbox" | "live";
  /** Gateway payment reference (capture id / payment intent / order id). */
  paymentReference?: string;
  /** Written by the seller, so there is no online checkout for it. */
  manual?: boolean;
  /** Printed and downloaded; on screen there is a Pay button instead. */
  paymentInstructions?: InvoicePaymentInstructions;
}

export interface InvoiceAccess {
  invoice: Invoice;
  role: InvoiceViewerRole;
  /** True when the customer can still pay this invoice. */
  payable: boolean;
  /** Ways to pay a hand-made invoice, the seller's pick first. */
  paymentMethods?: PayableInvoiceMethod[];
  /** Order invoices: methods the buyer can switch to, in checkout order. */
  orderMethods?: { id: string; name: string }[];
}
