import "server-only";

import { isSubscriptionProduct } from "@/lib/product-billing";
import type { Product } from "@/lib/types";
import { isPluginReady } from "./host";
import { getPlugin } from "./registry";
import { getPluginSettings } from "./settings";

/** Plugin buttons that can take this product's payment. */
export async function listCheckoutPlugins(
  methods: string[],
  product: Product,
  amount: number,
) {
  const currency = product.currency.toUpperCase();
  const providers = await Promise.all(
    methods.map(async (id) => {
      const plugin = getPlugin(id, "payment");
      if (
        !plugin ||
        // PayPal and Stripe draw their own buttons.
        plugin.builtIn ||
        (plugin.currencies && !plugin.currencies.includes(currency)) ||
        !(await isPluginReady(id, product.environment, product.storeId, "payment"))
      ) {
        return undefined;
      }
      const settings = await getPluginSettings(plugin, product.storeId);
      if (plugin.transfer?.unavailable?.(settings, { amount, currency })) {
        return undefined;
      }
      // Transfers cannot run a free trial.
      const subscriptions = Boolean(
        plugin.subscriptions ||
          (plugin.transfer?.renewals && product.trialDays === 0),
      );
      if (isSubscriptionProduct(product) && !subscriptions) return undefined;
      return {
        id: plugin.id,
        name: plugin.name,
        subscriptions,
        transfer: Boolean(plugin.transfer),
      };
    }),
  );
  return providers.filter((provider) => provider !== undefined);
}
