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
  const ready = async (mode: PayPalMode) =>
    hasReadyPaymentMethod(
      storeId ? await getStoreById(storeId, userId, mode) : undefined,
      mode,
    );
  const [sandbox, live] = await Promise.all([ready("sandbox"), ready("live")]);
  return { active, availability: { sandbox, live } };
}
