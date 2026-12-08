import { handlePluginWebhook } from "@/lib/payment-plugins/webhook";
import type { SepayWebhookRouteContext } from "./route.types";

// Kept for the URL sellers already saved in their SePay account.
export async function POST(
  request: Request,
  { params }: SepayWebhookRouteContext
) {
  const { userId, mode } = await params;
  return handlePluginWebhook(request, { provider: "sepay", userId, mode });
}
