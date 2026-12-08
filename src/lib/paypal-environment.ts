import "server-only";

import { hasReadyPaymentMethod } from "./payment-methods";
import type { PayPalMode } from "./types";
import type { PayPalEnvironmentState } from "./paypal-environment.types";
import { getStoreById } from "./stores";

export async function getPayPalEnvironmentState(
  userId: string,
  active: PayPalMode,
  storeId?: string
): Promise<PayPalEnvironmentState> {
  const store = storeId ? await getStoreById(storeId, userId) : undefined;
  const [sandbox, live] = await Promise.all([
    hasReadyPaymentMethod(store, "sandbox"),
    hasReadyPaymentMethod(store, "live"),
  ]);
  return { active, availability: { sandbox, live } };
}
