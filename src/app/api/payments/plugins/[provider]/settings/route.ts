import { getSessionUser } from "@/lib/auth";
import { getCheckoutDisplay, saveCheckoutDisplay } from "@/lib/checkout-display";
import { getCheckoutDisplayOptions } from "@/lib/checkout-display.utils";
import { getProviderFee, saveProviderFee } from "@/lib/payment-fees";
import { saveCountryRule } from "@/lib/payment-methods";
import { getPlugin } from "@/lib/payment-plugins/registry";
import {
  getPluginConnection,
  getPluginStatus,
  getPluginWebhookPath,
} from "@/lib/payment-plugins/host";
import {
  getPluginSettings,
  savePluginSettings,
  saveWebhookSecret,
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

/** Creates the webhook in the provider's account and saves its secret. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const id = (await params).provider;
  const body = (await request.json().catch(() => null)) as {
    mode?: string;
  } | null;
  const mode = body?.mode;
  if (mode !== "sandbox" && mode !== "live") return jsonError("Invalid mode");
  const connection = await getPluginConnection(id, mode);
  if (
    !connection?.plugin.setupWebhook ||
    !(await getPluginStatus(connection.plugin, mode)).canSetupWebhook
  ) {
    return jsonError("Set the API key first", 409);
  }
  const webhookUrl = await getRuntimeAbsoluteUrl(
    getPluginWebhookPath(id, user.id, mode),
    request.url,
  );
  if (!webhookUrl.startsWith("https://")) {
    return jsonError("Webhooks need a public https address", 409);
  }
  try {
    const { secret } = await connection.plugin.setupWebhook(connection.context, {
      webhookUrl,
    });
    await saveWebhookSecret(id, mode, secret);
    return Response.json({ success: true });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Could not set up the webhook",
      502,
    );
  }
}

/** The provider's transaction fee and what to prefill it with, and how it opens. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const plugin = getPlugin((await params).provider, "payment");
  if (!plugin) return jsonError("Unknown payment provider", 404);
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return jsonError("Store not found", 404);
  return Response.json({
    fee: await getProviderFee(store.id, plugin.id, user.environment),
    typical: plugin.typicalFee,
    currency: store.currency,
    display: await getCheckoutDisplay(store.id, plugin.id, user.environment),
    displayOptions: getCheckoutDisplayOptions(plugin),
  });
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
  // Sent on its own, so it leaves the other settings alone.
  if (body && typeof body === "object" && "fee" in body) {
    return Response.json({
      fee: await saveProviderFee(
        store.id,
        plugin.id,
        user.environment,
        body.fee,
      ),
    });
  }
  if (body && typeof body === "object" && "display" in body) {
    return Response.json({
      display: await saveCheckoutDisplay(
        store.id,
        plugin.id,
        user.environment,
        body.display,
      ),
    });
  }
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
