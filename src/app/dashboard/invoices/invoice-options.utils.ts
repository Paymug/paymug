import "server-only";

import { listOrdersByUser, listProductsByUser } from "@/lib/db";
import type { InvoiceLineProduct } from "@/lib/manual-invoices.types";
import type { PayPalMode } from "@/lib/types";
import type { InvoiceCustomerOption } from "./invoices.types";

/** Only what pricing needs, so delivery content stays on the server. */
export async function listInvoiceProducts(
  userId: string,
  storeId: string,
  environment: PayPalMode,
): Promise<InvoiceLineProduct[]> {
  const products = await listProductsByUser(userId, storeId, environment);
  return products.map((product) => ({
    id: product.id,
    name: product.name,
    price: product.price,
    currency: product.currency.toUpperCase(),
    options: product.options,
    bundles: product.bundles,
    generateLicense: product.generateLicense,
    licenseSeatLimit: product.licenseSeatLimit,
    extraSeatsEnabled: product.extraSeatsEnabled,
    extraSeatTiers: product.extraSeatTiers,
    extraSeatLabel: product.extraSeatLabel,
  }));
}

/** Past buyers, offered as suggestions. */
export async function listInvoiceCustomers(
  userId: string,
  storeId: string,
  environment: PayPalMode,
): Promise<InvoiceCustomerOption[]> {
  const customers = new Map<string, string>();
  for (const order of await listOrdersByUser(userId, storeId, environment)) {
    const email = order.customerEmail.trim().toLowerCase();
    if (email && !customers.get(email)) {
      customers.set(email, order.customerName || "");
    }
  }
  return [...customers].map(([email, name]) => ({ email, name }));
}
