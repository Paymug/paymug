import "server-only";

import { isSubscriptionProduct } from "@/lib/product-billing";
import type { Product } from "@/lib/types";
import { isPluginReady } from "./host";
import { getPlugin } from "./registry";
import { getPluginSettings } from "./settings";
import { resolvePluginCharge } from "./charge";

/** Plugin buttons that can take this product's payment. */
export async function listCheckoutPlugins(
  methods: string[],
  product: Product,
  amountFor: (pluginId: string) => number,
) {
  const providers = await Promise.all(
    methods.map(async (id) => {
      const plugin = getPlugin(id, "payment");
      if (
        !plugin ||
        // PayPal and Stripe draw their own buttons.
        plugin.builtIn ||
        !(await isPluginReady(id, product.environment, product.storeId, "payment"))
      ) {
        return undefined;
      }
      const settings = await getPluginSettings(plugin, product.storeId, product.environment);
      const charge = await resolvePluginCharge(plugin, settings, product, amountFor(id));
      // Hosted subscriptions bill in the product's currency only.
      if (!charge || (charge.converted && isSubscriptionProduct(product) && !plugin.transfer)) {
        return undefined;
      }
      const subscriptions = Boolean(
        plugin.subscriptions || plugin.transfer?.renewals,
      );
      if (isSubscriptionProduct(product) && !subscriptions) return undefined;
      return {
        id: plugin.id,
        name: plugin.checkoutName || plugin.name,
        subscriptions,
        transfer: Boolean(plugin.transfer),
        cardForm: Boolean(plugin.cardForm),
        conversion: charge.converted
          ? { currency: charge.currency, factor: charge.factor }
          : undefined,
      };
    }),
  );
  return providers.filter((provider) => provider !== undefined);
}
