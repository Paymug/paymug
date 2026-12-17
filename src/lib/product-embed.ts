import "server-only";

import { getRuntimeEnvValue } from "./runtime-env";
import type { Store } from "./types";

/** The address embed.js is served from: the store's own domain when set. */
export async function getEmbedOrigin(store: Pick<Store, "domain">) {
  for (const address of [
    store.domain,
    await getRuntimeEnvValue("NEXT_PUBLIC_APP_URL"),
  ]) {
    try {
      if (address) return new URL(address).origin;
    } catch {
      // Not an address: try the next one.
    }
  }
  return undefined;
}
