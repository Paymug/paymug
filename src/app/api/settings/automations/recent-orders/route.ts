import { z } from "zod";
import {
  groupOrderAttempts,
  isIncompleteJourney,
} from "@/app/dashboard/orders/orders-page.utils";
import { getSessionUser } from "@/lib/auth";
import { sendCheckoutReminder } from "@/lib/checkout-reminder-send";
import { listOrdersByUser, listProductSummariesByUser } from "@/lib/db";
import { isInvoiceOrder } from "@/lib/invoice-order.utils";
import { requireProFeature } from "@/lib/pro-feature-access";
import { getStoreById } from "@/lib/stores";
import type { PublicUser } from "@/lib/types";
import { jsonError } from "@/lib/utils";
import type { RecentOrderJourney } from "./route.types";

const journeyLimit = 100;

const sendSchema = z.object({
  orderIds: z.array(z.string()).min(1).max(journeyLimit),
});

async function listJourneys(user: PublicUser) {
  const orders = await listOrdersByUser(
    user.id,
    user.activeStoreId,
    user.environment,
  );
  return groupOrderAttempts(orders.filter((order) => !isInvoiceOrder(order)));
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const denied = await requireProFeature("automations");
  if (denied) return denied;
  const all = await listJourneys(user);
  // Newest of each kind, so completed orders never push incomplete ones out.
  const recent = new Set([
    ...all.slice(0, journeyLimit),
    ...all
      .filter((group) => isIncompleteJourney(group.representative))
      .slice(0, journeyLimit),
  ]);
  const journeys: RecentOrderJourney[] = all
    .filter((group) => recent.has(group))
    .map(({ representative: order }) => ({
      id: order.id,
      createdAt: order.createdAt,
      status: order.status,
      incomplete: isIncompleteJourney(order),
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      productName: order.productName,
      amount: order.amount,
      currency: order.currency,
    }));
  return Response.json({ journeys });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const denied = await requireProFeature("automations");
  if (denied) return denied;
  const parsed = sendSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Select at least one order");
  const [store, journeys, products] = await Promise.all([
    getStoreById(user.activeStoreId, user.id, user.environment),
    listJourneys(user),
    listProductSummariesByUser(user.id, user.activeStoreId, user.environment),
  ]);
  if (!store) return jsonError("Store not found", 404);
  const selected = new Set(parsed.data.orderIds);
  const result = { sent: 0, failed: 0 };

  for (const { representative: order } of journeys) {
    // A journey paid since the list was opened no longer matches.
    if (!selected.has(order.id) || !isIncompleteJourney(order)) continue;
    const product = products.find(
      (item) => item.id === order.productId && item.status === "published",
    );
    if (!product) {
      result.failed += 1;
      continue;
    }
    try {
      await sendCheckoutReminder({
        store,
        environment: user.environment,
        product,
        email: order.customerEmail,
        name: order.customerName,
        order,
        requestUrl: request.url,
      });
      result.sent += 1;
    } catch (error) {
      console.error("Abandoned checkout email failed", order.id, error);
      result.failed += 1;
    }
  }
  return Response.json(result);
}
