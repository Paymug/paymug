import "server-only";

import { listProductsByUser } from "./db";
import {
  createFeatureRecord,
  findFeatureRecord,
  listFeatureRecords,
  updateFeatureRecord,
} from "./feature-records";
import type { FeatureRecord } from "./feature-records.types";
import { extraSeatsCustomKey } from "./extra-seats";
import { priceInvoiceLine } from "./manual-invoice-lines.utils";
import type {
  InvoiceLineRequest,
  ManualInvoice,
  ManualInvoiceLine,
} from "./manual-invoices.types";
import {
  productBundleCustomKeyPrefix,
  productOptionCustomKey,
} from "./product-configurations";
import type { PayPalMode } from "./types";

const MAX_LINES = 50;

const text = (value: unknown, limit = 200) =>
  typeof value === "string" ? value.trim().slice(0, limit) : "";

const isOptionKey = (key: string) =>
  key === productOptionCustomKey ||
  key === extraSeatsCustomKey ||
  key.startsWith(productBundleCustomKeyPrefix);

/** Throws a message meant for the seller. */
export function parseInvoiceLines(input: unknown): InvoiceLineRequest[] {
  if (!Array.isArray(input) || !input.length || input.length > MAX_LINES) {
    throw new Error(`Add between 1 and ${MAX_LINES} products`);
  }
  return input.map((item) => {
    const line = (item || {}) as Record<string, unknown>;
    const productId = text(line.productId);
    const quantity = Number(line.quantity);
    if (!productId) throw new Error("Pick a product for every item");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100_000) {
      throw new Error("Quantity must be a whole number of at least 1");
    }
    const options = Object.fromEntries(
      Object.entries((line.options || {}) as Record<string, unknown>)
        .filter(([key]) => isOptionKey(key))
        .map(([key, value]) => [key, text(value, 1000)]),
    );
    return { productId, quantity, options };
  });
}

/** Names and prices each item. All of them must share one currency. */
export async function priceInvoiceLines(
  requests: InvoiceLineRequest[],
  owner: Pick<ManualInvoice, "userId" | "storeId" | "environment">,
  saved?: ManualInvoice,
) {
  const products = await listProductsByUser(
    owner.userId,
    owner.storeId,
    owner.environment,
  );
  const priced = requests.map((request) => {
    const result = priceInvoiceLine(
      request,
      products.find((product) => product.id === request.productId),
      saved,
    );
    if (!result) throw new Error("Pick a product from your list");
    return result;
  });
  const { currency } = priced[0];
  if (priced.some((item) => item.currency !== currency)) {
    throw new Error("All products on an invoice must use the same currency");
  }
  return { lines: priced.map((item) => item.line), currency };
}

export function parseInvoiceCustomer(input: Record<string, unknown>) {
  const customerEmail = text(input.customerEmail).toLowerCase();
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw new Error("Enter a valid customer email");
  }
  return {
    customerEmail,
    customerName: customerEmail ? text(input.customerName) : "",
    paymentMethod: text(input.paymentMethod, 60),
  };
}

function toManualInvoice(record: FeatureRecord): ManualInvoice {
  const lines = record.data.lines as unknown as ManualInvoiceLine[];
  return {
    id: record.id,
    userId: record.userId,
    storeId: String(record.data.storeId),
    environment: record.environment,
    number: record.title,
    status: record.status === "paid" ? "paid" : "pending",
    lines,
    currency: String(record.data.currency),
    total: lines.reduce((sum, line) => sum + line.quantity * line.unitAmount, 0),
    customerEmail: record.subtitle || "",
    customerName: String(record.data.customerName || ""),
    paymentMethod: String(record.data.paymentMethod || ""),
    createdAt: record.createdAt,
    paidAt: record.data.paidAt ? String(record.data.paidAt) : undefined,
    paidWith: record.data.paidWith
      ? (record.data.paidWith as unknown as ManualInvoice["paidWith"])
      : undefined,
  };
}

export async function listManualInvoices(
  userId: string,
  storeId: string,
  environment: PayPalMode,
) {
  const records = await listFeatureRecords(userId, "invoices", environment);
  return records
    .filter((record) => record.data.storeId === storeId)
    .map(toManualInvoice);
}

export async function findManualInvoice(id: string, userId?: string) {
  const record = await findFeatureRecord(id, userId);
  return record?.feature === "invoices" ? toManualInvoice(record) : undefined;
}

export async function createManualInvoice(
  input: Pick<
    ManualInvoice,
    | "userId"
    | "storeId"
    | "environment"
    | "lines"
    | "currency"
    | "customerEmail"
    | "customerName"
    | "paymentMethod"
  >,
) {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const suffix = crypto.randomUUID().slice(0, 6).toUpperCase();
  const record = await createFeatureRecord(input.userId, "invoices", {
    environment: input.environment,
    title: `INV-${date}-${suffix}`,
    subtitle: input.customerEmail,
    status: "pending",
    data: {
      storeId: input.storeId,
      currency: input.currency,
      customerName: input.customerName,
      paymentMethod: input.paymentMethod,
      lines: input.lines.map((line) => ({ ...line })),
    },
  });
  return toManualInvoice(record);
}

export async function updateManualInvoice(
  invoice: ManualInvoice,
  patch: Partial<
    Pick<
      ManualInvoice,
      | "lines"
      | "currency"
      | "customerEmail"
      | "customerName"
      | "paymentMethod"
      | "status"
      | "paidWith"
    >
  >,
) {
  const next = { ...invoice, ...patch };
  const paidAt =
    next.status === "paid" ? invoice.paidAt || new Date().toISOString() : "";
  await updateFeatureRecord(invoice.id, invoice.userId, {
    subtitle: next.customerEmail,
    status: next.status,
    data: {
      storeId: next.storeId,
      currency: next.currency,
      customerName: next.customerName,
      paymentMethod: next.paymentMethod,
      lines: next.lines.map((line) => ({ ...line })),
      paidAt,
      ...(next.paidWith ? { paidWith: next.paidWith } : {}),
    },
  });
}
