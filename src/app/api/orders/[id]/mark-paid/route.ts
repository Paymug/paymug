import { getSessionUser } from "@/lib/auth";
import { findOrderById } from "@/lib/db";
import { completePluginOrder } from "@/lib/payment-plugins/order";
import { getPaymentPlugin } from "@/lib/payment-plugins/registry";
import { jsonError } from "@/lib/utils";

type Ctx = { params: Promise<{ id: string }> };

/** For sellers who saw the transfer arrive but it was not matched. */
export async function POST(request: Request, ctx: Ctx) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const { id } = await ctx.params;
  const order = await findOrderById(id);
  if (!order || order.userId !== user.id) return jsonError("Not found", 404);
  if (!getPaymentPlugin(order.gateway)?.transfer) {
    return jsonError("Only transfer orders can be marked as paid", 409);
  }
  if (order.status !== "pending") {
    return jsonError("Only pending orders can be marked as paid", 409);
  }
  try {
    await completePluginOrder(
      {
        type: "paid",
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
      },
      {
        provider: order.gateway,
        userId: order.userId,
        environment: order.environment,
      },
      request.url,
    );
  } catch (error) {
    console.error("Mark as paid failed", error);
    return jsonError(
      error instanceof Error ? error.message : "Could not mark as paid",
      500,
    );
  }
  return Response.json({ paid: true });
}
