import { getSessionUser } from "@/lib/auth";
import { saveCountryRule } from "@/lib/payment-methods";
import { getPlugin } from "@/lib/payment-plugins/registry";
import {
  getPluginConnection,
  getPluginWebhookPath,
} from "@/lib/payment-plugins/host";
import {
  getPluginSettings,
  savePluginSettings,
} from "@/lib/payment-plugins/settings";
import { getRuntimeAbsoluteUrl } from "@/lib/runtime-env";
import { getStoreById } from "@/lib/stores";
import { jsonError } from "@/lib/utils";

/** Runs the provider's sandbox webhook test. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const id = (await params).provider;
  const connection = await getPluginConnection(id, "sandbox");
  if (!connection?.webhookReady || !connection.plugin.testWebhook) {
    return jsonError("Set the sandbox webhook key first", 409);
  }
  const { plugin, context } = connection;
  const webhookUrl = await getRuntimeAbsoluteUrl(
    getPluginWebhookPath(plugin.id, user.id, "sandbox"),
    request.url,
  );
  try {
    return Response.json(
      await connection.plugin.testWebhook(
        context,
        await getPluginSettings(plugin, user.activeStoreId, "sandbox"),
        { webhookUrl },
      ),
    );
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Could not run the test",
      502,
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const plugin = getPlugin((await params).provider, "payment");
  if (!plugin) return jsonError("Unknown payment provider", 404);
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return jsonError("Store not found", 404);
  const body = await request.json().catch(() => null);
  if (body && typeof body === "object" && "countryRule" in body) {
    await saveCountryRule(
      store.id,
      plugin.id,
      user.environment,
      body.countryRule,
    );
  }
  return Response.json({
    settings: await savePluginSettings(
      plugin,
      store.id,
      user.environment,
      body,
    ),
  });
}
