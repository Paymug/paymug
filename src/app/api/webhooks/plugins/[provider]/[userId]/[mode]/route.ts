import { handlePluginWebhook } from "@/lib/payment-plugins/webhook";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string; userId: string; mode: string }> },
) {
  return handlePluginWebhook(request, await params);
}
