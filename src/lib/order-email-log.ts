import "server-only";

import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { orderEmailLogs } from "@/db/schema";
import type { Order } from "./types";
import type { TransactionalEmailContent } from "./transactional-email.types";
import type {
  OrderEmailKind,
  OrderEmailLogEntry,
} from "./order-email-log.types";

/** Never throws: a log failure must not fail the email or the order. */
async function recordOrderEmail(
  order: Order,
  kind: OrderEmailKind,
  content: TransactionalEmailContent,
  error?: unknown,
) {
  try {
    const db = await getDb();
    await db.insert(orderEmailLogs).values({
      id: crypto.randomUUID(),
      userId: order.userId,
      orderId: order.id,
      environment: order.environment,
      kind,
      toEmail: content.to,
      subject: content.subject,
      status: error ? "failed" : "sent",
      error: error
        ? (error instanceof Error ? error.message : String(error)).slice(0, 300)
        : null,
      createdAt: new Date().toISOString(),
    });
  } catch (logError) {
    console.error("Order email log failed", order.id, logError);
  }
}

/** Runs the send, then logs it as sent or failed. Rethrows send errors. */
export async function sendAndLogOrderEmail(
  order: Order,
  kind: OrderEmailKind,
  content: TransactionalEmailContent,
  send: () => Promise<boolean>,
): Promise<boolean> {
  try {
    const result = await send();
    await recordOrderEmail(order, kind, content, result ? undefined : "Email was not sent");
    return result;
  } catch (error) {
    await recordOrderEmail(order, kind, content, error);
    throw error;
  }
}

export async function listOrderEmails(
  orderIds: string[],
): Promise<Map<string, OrderEmailLogEntry[]>> {
  const byOrder = new Map<string, OrderEmailLogEntry[]>();
  if (orderIds.length === 0) return byOrder;
  const db = await getDb();
  const rows = await db
    .select()
    .from(orderEmailLogs)
    .where(inArray(orderEmailLogs.orderId, orderIds));
  for (const row of rows) {
    const list = byOrder.get(row.orderId) ?? [];
    list.push({
      id: row.id,
      orderId: row.orderId,
      kind: row.kind,
      toEmail: row.toEmail,
      subject: row.subject,
      status: row.status,
      error: row.error ?? undefined,
      createdAt: row.createdAt,
    });
    byOrder.set(row.orderId, list);
  }
  for (const list of byOrder.values()) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  return byOrder;
}
