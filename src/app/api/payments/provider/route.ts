import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  getPluginStatus,
  getPluginWebhookPath,
} from "@/lib/payment-plugins/host";
import { listPlugins } from "@/lib/payment-plugins/registry";
import {
  getCountryRule,
  getStorePaymentMethods,
  isKnownPaymentMethod,
  listPaymentMethodOptions,
  saveStorePaymentMethods,
} from "@/lib/payment-methods";
import { getPluginSettings } from "@/lib/payment-plugins/settings";
import { getRuntimeAbsoluteUrl } from "@/lib/runtime-env";
import { getStoreById, updateStore } from "@/lib/stores";
import { jsonError } from "@/lib/utils";
import type { PayPalMode } from "@/lib/types";

async function listPluginProviders(
  userId: string,
  storeId: string,
  requestUrl: string,
  mode: PayPalMode,
) {
  return Promise.all(
    // PayPal and Stripe have their own setup cards.
    listPlugins("payment").filter((plugin) => !plugin.builtIn).map(async (plugin) => {
      const [sandbox, live] = await Promise.all(
        (["sandbox", "live"] as const).map(async (statusMode) => ({
          ...(await getPluginStatus(plugin, statusMode, storeId)),
          webhookUrl: await getRuntimeAbsoluteUrl(
            getPluginWebhookPath(plugin.id, userId, statusMode),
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
        countryRule: await getCountryRule(storeId, plugin.id, mode),
        settings: await getPluginSettings(plugin, storeId, mode),
        setupSteps: plugin.setupSteps || [],
        canTestWebhook: !plugin.builtIn && Boolean(plugin.testWebhook),
      };
    })
  );
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return jsonError("Store not found", 404);
  const [enabled, methods, plugins] = await Promise.all([
    getStorePaymentMethods(store),
    listPaymentMethodOptions(store.id),
    listPluginProviders(user.id, store.id, request.url, store.environment),
  ]);
  return Response.json({ enabled, methods, plugins });
}

const methodsSchema = z.object({
  enabled: z
    .array(z.string().refine(isKnownPaymentMethod))
    .min(1)
    .max(20),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const parsed = methodsSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Choose at least one payment method");
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return jsonError("Store not found", 404);
  const enabled = [...new Set(parsed.data.enabled)];
  const [current, methods] = await Promise.all([
    getStorePaymentMethods(store),
    listPaymentMethodOptions(store.id),
  ]);
  const unready = methods.find(
    (method) =>
      !method.configured &&
      enabled.includes(method.id) &&
      !current.includes(method.id)
  );
  if (unready) return jsonError(`Set up ${unready.name} first`, 409);
  await saveStorePaymentMethods(store, enabled);
  // The store keeps one main provider for the setup checklist.
  if (!enabled.includes(store.paymentGateway)) {
    await updateStore(store.id, user.id, { paymentGateway: enabled[0] }, user.environment);
  }
  return Response.json({ enabled });
}
