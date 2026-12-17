import type { PayPalMode, Product } from "./types";

/** What the seller picks for one item. */
export interface InvoiceLineRequest {
  productId: string;
  quantity: number;
  /** Variant, add-ons and extra seats, keyed as at checkout. */
  options: Record<string, string>;
}

export interface ManualInvoiceLine extends InvoiceLineRequest {
  description: string;
  /** In cents. */
  unitAmount: number;
}

export type InvoiceLineProduct = Pick<
  Product,
  | "id"
  | "name"
  | "price"
  | "currency"
  | "options"
  | "bundles"
  | "generateLicense"
  | "licenseSeatLimit"
  | "extraSeatsEnabled"
  | "extraSeatTiers"
  | "extraSeatLabel"
>;

/** An invoice the seller wrote by hand, not tied to an order. */
export interface ManualInvoice {
  id: string;
  userId: string;
  storeId: string;
  environment: PayPalMode;
  number: string;
  status: "pending" | "paid";
  lines: ManualInvoiceLine[];
  currency: string;
  /** In cents. */
  total: number;
  /** The seller's pick; empty lets the first available one lead. */
  paymentMethod: string;
  /** Empty until the invoice is assigned to a customer. */
  customerEmail: string;
  customerName: string;
  createdAt: string;
  paidAt?: string;
  /** How it was paid, kept when the payment settles it. */
  paidWith?: { gateway: string; reference: string };
}
