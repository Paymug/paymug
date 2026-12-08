import "server-only";

import { headers } from "next/headers";
import { STORE_MODE_HEADER } from "./store-mode.utils";
import type { PayPalMode } from "./types";

/** Mode of the address being visited. Never the dashboard switch. */
export async function getRequestMode(): Promise<PayPalMode> {
  return (await headers()).get(STORE_MODE_HEADER) === "sandbox"
    ? "sandbox"
    : "live";
}
