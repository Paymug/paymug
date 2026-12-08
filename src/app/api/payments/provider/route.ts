import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  getPluginStatus,
  getPluginWebhookPath,
} from "@/lib/payment-plugins/host";
import { getPaymentPlugin, listPaymentPlugins } from "@/lib/payment-plugins/registry";
import { getPluginSettings } from "@/lib/payment-plugins/settings";
import { getRuntimeAbsoluteUrl } from "@/lib/runtime-env";
import { getStoreById, updateStore } from "@/lib/stores";
import { jsonError } from "@/lib/utils";

async function listPluginProviders(
  userId: string,
  storeId: string,
  requestUrl: string
) {
  return Promise.all(
    listPaymentPlugins().map(async (plugin) => {
      const [sandbox, live] = await Promise.all(
        (["sandbox", "live"] as const).map(async (mode) => ({
          ...(await getPluginStatus(plugin, mode, storeId)),
          webhookUrl: await getRuntimeAbsoluteUrl(
            getPluginWebhookPath(plugin.id, userId, mode),
            requestUrl
          ),
        }))
      );
      const label = plugin.currencies
        ? `${plugin.name} (${plugin.currencies.join(", ")})`
        : plugin.name;
      return {
        id: plugin.id,
        name: plugin.name,
        label,
        sandbox,
        live,
        fields: plugin.settings || [],
        settings: await getPluginSettings(plugin, storeId),
        setupSteps: plugin.setupSteps || [],
      };
    })
  );
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const store = await getStoreById(user.activeStoreId, user.id);
  if (!store) return jsonError("Store not found", 404);
  return Response.json({
    provider: store.paymentGateway,
    plugins: await listPluginProviders(user.id, store.id, request.url),
  });
}

const providerSchema = z.object({
  provider: z
    .string()
    .refine(
      (id) => id === "paypal" || id === "stripe" || Boolean(getPaymentPlugin(id))
    ),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const parsed = providerSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Invalid payment provider");
  const store = await updateStore(user.activeStoreId, user.id, {
    paymentGateway: parsed.data.provider,
  });
  if (!store) return jsonError("Store not found", 404);
  return Response.json({ provider: store.paymentGateway });
}
