import { modePath } from "./store-mode.utils";
import type { PayPalMode, Store } from "./types";

/** Prefix for links below a storefront: `""`, `/s/slug`, `/sandbox` or `/sandbox/s/slug`. */
export function getStorefrontBasePath(
  store: Store,
  primaryStore: Store | undefined,
  mode: PayPalMode,
): string {
  const path = store.id === primaryStore?.id ? "" : `/s/${store.slug}`;
  return mode === "sandbox" ? modePath(mode, path || "/") : path;
}
