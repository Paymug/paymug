import { getSessionUser } from "@/lib/auth";
import { saveCountryRule } from "@/lib/payment-methods";
import { getPlugin } from "@/lib/payment-plugins/registry";
import { savePluginSettings } from "@/lib/payment-plugins/settings";
import { getStoreById } from "@/lib/stores";
import { jsonError } from "@/lib/utils";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const plugin = getPlugin((await params).provider, "payment");
  if (!plugin) return jsonError("Unknown payment provider", 404);
  const store = await getStoreById(user.activeStoreId, user.id);
  if (!store) return jsonError("Store not found", 404);
  const body = await request.json().catch(() => null);
  if (body && typeof body === "object" && "countryRule" in body) {
    await saveCountryRule(store.id, plugin.id, body.countryRule);
  }
  return Response.json({
    settings: await savePluginSettings(plugin, store.id, body),
  });
}
