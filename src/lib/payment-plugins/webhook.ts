import "server-only";

import { WebhookSignatureError } from "@paymug/plugin-sdk";
import { findFeatureRecordByDataValue } from "@/lib/feature-records";
import { getPluginConnection } from "./host";
import { completePluginOrder, failPluginOrder } from "./order";
import { syncPluginSubscription } from "./subscription";
import { completeTransfer } from "./transfer";

export async function handlePluginWebhook(
  request: Request,
  { provider, userId, mode }: { provider: string; userId: string; mode: string },
): Promise<Response> {
  if (mode !== "sandbox" && mode !== "live") {
    return Response.json({ error: "Invalid mode" }, { status: 400 });
  }
  const connection = await getPluginConnection(provider, mode);
  if (!connection?.webhookReady) {
    return Response.json({ error: "Webhook is not configured" }, { status: 404 });
  }
  try {
    const parsed = await connection.plugin.parseWebhook(connection.context, request);
    const scope = { provider, userId, environment: connection.context.mode };
    for (const event of [parsed ?? []].flat()) {
      if (event.type === "paid") {
        await completePluginOrder(event, scope, request.url);
      } else if (event.type === "failed") {
        await failPluginOrder(event, scope);
      } else if (event.type === "transfer") {
        await completeTransfer(event, scope, request.url);
      } else {
        const record = await findFeatureRecordByDataValue(
          "subscriptions",
          "pluginSubscriptionRef",
          event.reference,
          mode,
          userId,
        );
        if (!record || record.data.pluginProvider !== provider) {
          throw new Error("Subscription not found");
        }
        await syncPluginSubscription(record.id, request.url, {
          recordCharges: event.recordCharges !== false,
        });
      }
    }
    return Response.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not process webhook";
    return Response.json(
      { error: message },
      { status: error instanceof WebhookSignatureError ? 401 : 400 },
    );
  }
}
