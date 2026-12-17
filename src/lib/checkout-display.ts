import "server-only";

import type { CheckoutDisplays } from "./checkout-display.types";
import { parseCheckoutDisplay } from "./checkout-display.utils";
import { readModeSetting, writeModeSetting } from "./mode-settings";
import { getPlugin } from "./payment-plugins/registry";
import type { PayPalMode } from "./types";

const displayKey = (storeId: string, pluginId: string) =>
  `checkout-display:${storeId}:${pluginId}`;

export async function getCheckoutDisplay(
  storeId: string | undefined,
  pluginId: string,
  mode: PayPalMode,
) {
  const plugin = getPlugin(pluginId, "payment");
  if (!storeId || !plugin) return undefined;
  return parseCheckoutDisplay(
    await readModeSetting(displayKey(storeId, pluginId), mode),
    plugin,
  );
}

export async function saveCheckoutDisplay(
  storeId: string,
  pluginId: string,
  mode: PayPalMode,
  input: unknown,
) {
  const plugin = getPlugin(pluginId, "payment");
  const display = plugin && parseCheckoutDisplay(input, plugin);
  await writeModeSetting(displayKey(storeId, pluginId), mode, display ?? null);
  return display;
}

export async function getCheckoutDisplays(
  storeId: string | undefined,
  pluginIds: string[],
  mode: PayPalMode,
) {
  const displays: CheckoutDisplays = {};
  await Promise.all(
    pluginIds.map(async (id) => {
      const display = await getCheckoutDisplay(storeId, id, mode);
      if (display) displays[id] = display;
    }),
  );
  return displays;
}
