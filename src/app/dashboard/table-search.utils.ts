import { getCustomerId } from "@/lib/customer-link.utils";
import type { ManualInvoice } from "@/lib/manual-invoices.types";
import type { PaymentReport } from "@/lib/payment-issue-reports";
import type { Order, Product } from "@/lib/types";
import type { CustomerSummary } from "./customers/customers.types";
import type { LicenseRow } from "./licenses/licenses.types";
import { formatOrderNumber } from "./orders/orders.utils";

/** The fields each table searches, used in the browser and on the server. */
export type SearchFields = Array<string | null | undefined>;

export function matchesSearch(query: string, fields: SearchFields) {
  const needle = query.trim().toLowerCase();
  return !needle || fields.some((field) => field?.toLowerCase().includes(needle));
}

type SearchableOrder = Pick<
  Order,
  | "id"
  | "productName"
  | "customerEmail"
  | "customerName"
  | "status"
  | "gateway"
  | "discountCode"
>;

export function orderSearchFields(order: SearchableOrder): SearchFields {
  return [
    order.id,
    formatOrderNumber(order.id),
    order.customerEmail,
    order.customerName,
    order.productName,
    order.status,
    order.gateway,
    order.discountCode,
  ];
}

export function customerSearchFields(customer: CustomerSummary): SearchFields {
  return [
    getCustomerId(customer.email),
    customer.email,
    customer.name,
    ...customer.orders.flatMap((order) => [
      order.id,
      formatOrderNumber(order.id),
      order.productName,
    ]),
  ];
}

export function licenseSearchFields(license: LicenseRow): SearchFields {
  return [
    license.id,
    license.key,
    license.product,
    license.customerEmail,
    license.customerName,
    license.status,
  ];
}

export function invoiceSearchFields(invoice: ManualInvoice): SearchFields {
  return [
    invoice.id,
    invoice.number,
    invoice.customerName,
    invoice.customerEmail,
    invoice.status,
    ...invoice.lines.map((line) => line.description),
  ];
}

export function reportSearchFields(report: PaymentReport): SearchFields {
  return [
    report.id,
    report.productName,
    report.email,
    report.description,
    report.status,
  ];
}

export function productSearchFields(product: Product): SearchFields {
  return [product.id, product.name, product.slug];
}

export function abandonmentSearchFields(row: {
  id: string;
  productName?: string;
  email?: string | null;
  answer?: string | null;
}): SearchFields {
  return [row.id, row.productName, row.email, row.answer];
}
