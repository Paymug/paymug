import { z } from "zod";
import {
  groupOrderAttempts,
  isIncompleteJourney,
} from "@/app/dashboard/orders/orders-page.utils";
import { listAbandonmentResponses } from "@/lib/abandonment-responses";
import { getSessionUser } from "@/lib/auth";
import { sendCheckoutReminder } from "@/lib/checkout-reminder-send";
import { listOrdersByUser, listProductSummariesByUser } from "@/lib/db";
import { isInvoiceOrder } from "@/lib/invoice-order.utils";
import { requireProFeature } from "@/lib/pro-feature-access";
import { getStoreById } from "@/lib/stores";
import { jsonError } from "@/lib/utils";
import type { SendAbandonmentRemindersResult } from "./route.types";

const sendSchema = z.object({
  responseIds: z.array(z.string()).min(1).max(100),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const denied = await requireProFeature("automations");
  if (denied) return denied;
  const parsed = sendSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Select at least one response");
  const store = await getStoreById(
    user.activeStoreId,
    user.id,
    user.environment,
  );
  if (!store) return jsonError("Store not found", 404);
  const [responses, orders, products] = await Promise.all([
    listAbandonmentResponses({
      userId: user.id,
      storeId: store.id,
      environment: user.environment,
    }),
    listOrdersByUser(user.id, store.id, user.environment),
    listProductSummariesByUser(user.id, store.id, user.environment),
  ]);
  const journeys = groupOrderAttempts(
    orders.filter((order) => !isInvoiceOrder(order)),
  );
  const selected = new Set(parsed.data.responseIds);
  // One email for each buyer and product, however many answers they left.
  const handled = new Set<string>();
  const result: SendAbandonmentRemindersResult = {
    sent: 0,
    failed: 0,
    skipped: 0,
  };

  for (const response of responses) {
    if (!selected.has(response.id)) continue;
    const email = response.email?.trim().toLowerCase();
    const product = products.find(
      (item) => item.id === response.productId && item.status === "published",
    );
    if (!email || !product) {
      result.failed += 1;
      continue;
    }
    const key = `${email}|${product.id}`;
    if (handled.has(key)) continue;
    handled.add(key);

    const matches = (order: (typeof orders)[number]) =>
      order.productId === product.id &&
      order.customerEmail.trim().toLowerCase() === email;
    if (
      orders.some(
        (order) =>
          matches(order) && order.paidAt && order.paidAt > response.createdAt,
      )
    ) {
      result.skipped += 1;
      continue;
    }
    const latest = journeys.find((group) =>
      matches(group.representative),
    )?.representative;
    const order = latest && isIncompleteJourney(latest) ? latest : undefined;
    try {
      await sendCheckoutReminder({
        store,
        environment: user.environment,
        product,
        email,
        name: order?.customerName,
        order,
        requestUrl: request.url,
      });
      result.sent += 1;
    } catch (error) {
      console.error("Abandoned checkout email failed", response.id, error);
      result.failed += 1;
    }
  }
  return Response.json(result);
}
