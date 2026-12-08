import "server-only";

import { createHash } from "node:crypto";
import type { PaymentWebhookEvent } from "@paymug/plugin-sdk";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { findOrderById, updateOrder } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import { completePluginOrder } from "./order";
import type { PluginOrderScope } from "./order.types";
import { getOrderCharge } from "@/lib/currency.utils";

/** No 0/O or 1/I, so it survives being retyped. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** What the buyer types in the transfer so the order can be found again. */
export function getTransferReference(orderId: string) {
  const hash = createHash("sha256").update(orderId).digest();
  return `PM${Array.from(hash.subarray(0, 8), (byte) => ALPHABET[byte % 32]).join("")}`;
}

/** The order whose reference appears first in the payer's text. */
async function findOrderByReference(text: string, scope: PluginOrderScope) {
  const normalized = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!normalized.includes("PM")) return undefined;
  const db = await getDb();
  const rows = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.userId, scope.userId),
        eq(orders.gateway, scope.provider),
        eq(orders.environment, scope.environment),
      ),
    );
  let match: { id: string; position: number } | undefined;
  for (const { id } of rows) {
    const position = normalized.indexOf(getTransferReference(id));
    if (position >= 0 && (!match || position < match.position)) {
      match = { id, position };
    }
  }
  return match && findOrderById(match.id);
}

/**
 * Money that matches no order is ignored: sellers receive other payments in the
 * same account. Safe to receive again.
 */
export async function completeTransfer(
  event: Extract<PaymentWebhookEvent, { type: "transfer" }>,
  scope: PluginOrderScope,
  requestUrl: string,
) {
  const order = await findOrderByReference(event.reference, scope);
  if (!order || order.status !== "pending") return;
  const charge = getOrderCharge(order);
  if (
    event.currency.toUpperCase() !== charge.currency ||
    event.amount < charge.amount
  ) {
    await updateOrder(order.id, {
      paymentFailureDetails: `Received ${formatMoney(event.amount, event.currency)} (payment ${event.paymentId}), expected ${formatMoney(charge.amount, charge.currency)}.`,
    });
    return;
  }
  await completePluginOrder(
    {
      type: "paid",
      orderId: order.id,
      amount: charge.amount,
      currency: charge.currency,
      paymentId: event.paymentId,
    },
    scope,
    requestUrl,
  );
}
