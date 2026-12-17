import "server-only";

import { getCustomerSession } from "./customer-auth";
import { getSessionUser } from "./auth";
import { findOrderById, findProductById, findProductForOrder } from "./db";
import {
  defaultExtraSeatLabel,
  extraSeatsCustomKey,
  getExtraSeatUnitPrice,
  parseExtraSeatCount,
  seatAddOnCustomKey,
} from "./extra-seats";
import { headers } from "next/headers";
import {
  getInvoicePaymentInstructions,
  listInvoiceMethods,
  listStoreInvoiceMethods,
} from "./invoice-payments";
import { getRequestOrigin } from "./request-origin.utils";
import { getRuntimeAbsoluteUrl } from "./runtime-env";
import { modePath } from "./store-mode.utils";
import { invoiceOrderCustomKey } from "./invoice-order.utils";
import { findManualInvoice } from "./manual-invoices";
import type { ManualInvoice } from "./manual-invoices.types";
import { resolveProductConfiguration } from "./product-configurations";
import { formatMoney } from "./format";
import { getStoreById } from "./stores";
import { getGatewayName } from "./payment-plugins/registry";
import type { Order, Product } from "./types";
import type {
  Invoice,
  InvoiceAccess,
  InvoiceItem,
  InvoiceViewerRole,
} from "./invoices.types";

export function formatInvoiceNumber(order: Pick<Order, "id" | "createdAt">) {
  const date = order.createdAt.slice(0, 10).replaceAll("-", "");
  return `INV-${date}-${order.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}`;
}

export function isInvoicePayable(status: Order["status"]) {
  return status === "pending" || status === "failed";
}

/**
 * Splits the order price into product, add-on and extra seat lines. Orders only
 * store the combined price, so the split comes from the product's current
 * pricing and is used only when it adds up to exactly what was ordered.
 */
export function buildInvoiceItems(
  order: Pick<Order, "productName" | "variantName" | "custom">,
  subtotal: number,
  product?: Product,
): InvoiceItem[] {
  const name = order.variantName
    ? `${order.productName} — ${order.variantName}`
    : order.productName;
  const seats = parseExtraSeatCount(order.custom);
  const seatLabel = product?.extraSeatLabel || defaultExtraSeatLabel;
  const line = (description: string, amount: number): InvoiceItem => ({
    description,
    quantity: 1,
    unitAmount: amount,
    amount,
  });

  if (order.custom[seatAddOnCustomKey] && seats > 0) {
    return [
      {
        description: `${seatLabel} — ${name}`,
        quantity: seats,
        unitAmount: subtotal % seats === 0 ? subtotal / seats : undefined,
        amount: subtotal,
      },
    ];
  }

  if (product) {
    const configuration = resolveProductConfiguration(product, order.custom);
    if (
      configuration.price === subtotal &&
      configuration.extraSeats === seats
    ) {
      const addOns = configuration.selectedBundleChoices.map(
        ({ bundle, choice }) =>
          line(`${bundle.name}: ${choice.name}`, choice.price),
      );
      const base = addOns.reduce(
        (remaining, item) => remaining - (item.amount ?? 0),
        subtotal - configuration.extraSeatsPrice,
      );
      // Consecutive seats sharing a tier price become one line.
      const seatLines: InvoiceItem[] = [];
      for (let seat = 1; seat <= seats; seat += 1) {
        const price = getExtraSeatUnitPrice(product.extraSeatTiers, seat);
        const last = seatLines.at(-1);
        if (last && last.unitAmount === price) {
          last.quantity += 1;
          last.amount = last.quantity * price;
        } else {
          seatLines.push(line(seatLabel, price));
        }
      }
      return [line(name, base), ...addOns, ...seatLines];
    }
  }

  // Pricing changed since the order (or a custom amount): keep one price.
  return [
    line(name, subtotal),
    ...(order.custom[extraSeatsCustomKey] && seats > 0
      ? [{ description: `${seatLabel} (included above)`, quantity: seats }]
      : []),
  ];
}

async function buildInvoice(order: Order): Promise<Invoice> {
  const store = order.storeId
    ? await getStoreById(order.storeId, undefined, order.environment).catch(() => undefined)
    : undefined;
  const subtotal =
    order.productPrice ??
    order.amount + order.discountAmount - order.transactionFeeAmount;
  const product = await findProductForOrder(order).catch(() => undefined);
  return {
    id: order.id,
    number: formatInvoiceNumber(order),
    status: order.status,
    issuedAt: order.createdAt,
    paidAt: order.paidAt,
    storeName: store?.name || "Store",
    storeLogoImageUrl: store?.logoImageUrl || undefined,
    customerName: order.customerName || order.customerEmail,
    customerEmail: order.customerEmail,
    items: buildInvoiceItems(order, subtotal, product),
    currency: order.currency,
    subtotal,
    discountCode: order.discountCode,
    discountAmount: order.discountAmount,
    transactionFeeAmount: order.transactionFeeAmount,
    adjustmentAmount:
      order.amount -
      (subtotal - order.discountAmount + order.transactionFeeAmount),
    total: order.amount,
    gateway: order.gateway,
    gatewayName: getGatewayName(order.gateway),
    environment: order.environment,
    paymentReference:
      order.paypalCaptureId ||
      order.stripePaymentIntentId ||
      order.paypalOrderId ||
      order.providerPaymentId ||
      undefined,
  };
}

async function buildFromManual(manual: ManualInvoice): Promise<Invoice> {
  const store = await getStoreById(
    manual.storeId,
    undefined,
    manual.environment,
  ).catch(() => undefined);
  return {
    id: manual.id,
    number: manual.number,
    status: manual.status,
    issuedAt: manual.createdAt,
    paidAt: manual.paidAt,
    storeName: store?.name || "Store",
    storeLogoImageUrl: store?.logoImageUrl || undefined,
    customerName:
      manual.customerName || manual.customerEmail || "No customer yet",
    customerEmail: manual.customerEmail,
    items: manual.lines.map((line) => ({
      ...line,
      amount: line.quantity * line.unitAmount,
    })),
    currency: manual.currency,
    subtotal: manual.total,
    discountAmount: 0,
    transactionFeeAmount: 0,
    adjustmentAmount: 0,
    total: manual.total,
    gateway: (manual.paidWith?.gateway ?? "manual") as Order["gateway"],
    gatewayName: manual.paidWith
      ? getGatewayName(manual.paidWith.gateway)
      : undefined,
    paymentReference: manual.paidWith?.reference || undefined,
    environment: manual.environment,
    manual: true,
  };
}

/** Who is looking: the merchant who owns it, its customer, or nobody. */
export async function getInvoiceViewer(owner: {
  userId: string;
  customerEmail: string;
}): Promise<InvoiceViewerRole | undefined> {
  const user = await getSessionUser();
  if (user && user.id === owner.userId) return "merchant";
  const customer = await getCustomerSession();
  return customer &&
    customer.email.trim().toLowerCase() ===
      owner.customerEmail.trim().toLowerCase()
    ? "customer"
    : undefined;
}

/**
 * Loads an invoice for the signed-in merchant who owns the order, or the
 * signed-in customer whose email matches it. Returns null otherwise.
 */
export async function getInvoiceAccess(
  orderId: string,
): Promise<InvoiceAccess | null> {
  const order = await findOrderById(orderId);
  const manual = order ? undefined : await findManualInvoice(orderId);
  const owner = order || manual;
  if (!owner) return null;
  // Anyone holding the link may see and pay an unpaid invoice. A paid one
  // shows how it was paid, so it stays with its seller and customer.
  const unpaid = order
    ? isInvoicePayable(order.status)
    : manual!.status !== "paid";
  const role = (await getInvoiceViewer(owner)) ?? (unpaid ? "guest" : undefined);
  if (!role) return null;
  if (order) {
    return {
      invoice: await buildInvoice(order),
      role,
      payable: role !== "merchant" && isInvoicePayable(order.status),
      orderMethods: isInvoicePayable(order.status)
        ? await listOrderMethods(order)
        : undefined,
    };
  }
  const invoice = await buildFromManual(manual!);
  const open = manual!.status !== "paid";
  invoice.paymentInstructions = await getInvoicePaymentInstructions(
    manual!,
    await getRuntimeAbsoluteUrl(
      modePath(manual!.environment, `/invoices/${manual!.id}`),
      `${getRequestOrigin(await headers())}/`,
    ),
  );
  const paymentMethods = open ? await listInvoiceMethods(manual!) : [];
  return {
    invoice,
    role,
    payable: paymentMethods.length > 0 && Boolean(manual!.customerEmail),
    paymentMethods,
  };
}

/** Methods the store takes, the order's own first. */
async function listOrderMethods(order: Order) {
  if (!order.storeId) return [];
  const methods = await listStoreInvoiceMethods({
    userId: order.userId,
    storeId: order.storeId,
    environment: order.environment,
  }).catch(() => []);
  return methods
    .map(({ id, name }) => ({ id, name }))
    .sort(
      (a, b) =>
        Number(b.id === order.gateway) - Number(a.id === order.gateway),
    );
}

/** Where the customer should go to pay an unpaid invoice. */
export async function getInvoicePayPath(order: Order): Promise<string | null> {
  const manualId = order.custom[invoiceOrderCustomKey];
  if (manualId) return modePath(order.environment, `/invoices/${manualId}`);
  const product = await findProductById(order.productId);
  if (!product) return null;
  const { getProductPublicPath } = await import("./product-paths");
  return getProductPublicPath(product);
}

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** Label and formatted value of each row between the items and the total. */
export function getInvoiceSummary(invoice: Invoice): [string, string][] {
  const money = (cents: number) => formatMoney(cents, invoice.currency);
  const rows: [string, string][] = [["Subtotal", money(invoice.subtotal)]];
  if (invoice.discountAmount) {
    const code = invoice.discountCode ? ` (${invoice.discountCode})` : "";
    rows.push([`Discount${code}`, `-${money(invoice.discountAmount)}`]);
  }
  if (invoice.transactionFeeAmount) {
    rows.push(["Fees", money(invoice.transactionFeeAmount)]);
  }
  if (invoice.adjustmentAmount) {
    rows.push(["Adjustment", money(invoice.adjustmentAmount)]);
  }
  return rows;
}

/** Self-contained HTML document used for the downloadable invoice. */
export function renderInvoiceHtml(invoice: Invoice): string {
  const money = (cents: number) => formatMoney(cents, invoice.currency);
  const date = (value: string) =>
    new Date(value).toLocaleDateString("en-US", { dateStyle: "long" });
  const rows = getInvoiceSummary(invoice);
  const optionalMoney = (cents?: number) =>
    cents === undefined ? "—" : money(cents);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Invoice ${escapeHtml(invoice.number)}</title>
<style>
body{font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#22222b;max-width:720px;margin:40px auto;padding:0 20px}
h1{font-size:28px;margin:0}.muted{color:#7a7a8c}.top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start}
.badge{display:inline-block;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:600;text-transform:capitalize;background:#fef3c7;color:#92400e}
.badge.paid{background:#d1fae5;color:#065f46}.badge.failed,.badge.refunded{background:#fee2e2;color:#991b1b}
table{width:100%;border-collapse:collapse;margin-top:28px}th,td{text-align:left;padding:10px 0;border-bottom:1px solid #e8e8ee}
td.r,th.r{text-align:right;padding-left:16px;white-space:nowrap}.sum td:first-child{border-bottom:0}.total td{font-weight:700;font-size:16px;border-bottom:0}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:32px}
</style></head><body>
<div class="top"><div><h1>Invoice</h1><div class="muted">${escapeHtml(invoice.number)}</div></div>
<div style="text-align:right"><strong>${escapeHtml(invoice.storeName)}</strong><br><span class="badge ${escapeHtml(invoice.status)}">${escapeHtml(invoice.status)}</span></div></div>
<div class="meta"><div><div class="muted">Billed to</div>${escapeHtml(invoice.customerName)}<br>${escapeHtml(invoice.customerEmail)}</div>
<div><div class="muted">Issued</div>${date(invoice.issuedAt)}${invoice.paidAt ? `<div class="muted" style="margin-top:8px">Paid</div>${date(invoice.paidAt)}` : ""}</div></div>
<table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead><tbody>
${invoice.items.map((item) => `<tr><td>${escapeHtml(item.description)}</td><td class="r">${item.quantity}</td><td class="r">${optionalMoney(item.unitAmount)}</td><td class="r">${optionalMoney(item.amount)}</td></tr>`).join("\n")}
${rows.map(([label, value]) => `<tr class="sum"><td colspan="2"></td><td class="muted r">${escapeHtml(label)}</td><td class="r">${escapeHtml(value)}</td></tr>`).join("\n")}
<tr class="total"><td colspan="2"></td><td class="r">${invoice.status === "paid" ? "Total paid" : "Amount due"}</td><td class="r">${money(invoice.total)}</td></tr>
</tbody></table>
${
  invoice.paymentInstructions
    ? `<h3>${escapeHtml(invoice.paymentInstructions.title)}</h3>${invoice.paymentInstructions.rows
        .map(([label, value]) => `<div><span class="muted">${escapeHtml(label)}:</span> ${escapeHtml(value)}</div>`)
        .join("")}`
    : ""
}
${invoice.paymentReference ? `<p class="muted">Payment reference: ${escapeHtml(invoice.paymentReference)} (${escapeHtml(invoice.gateway)})</p>` : ""}
</body></html>`;
}
