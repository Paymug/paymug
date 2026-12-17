import type { StripeCardFormDetails } from "./card-form.types";
import type { StripeCheckoutDetails } from "./StripeCheckoutButton.types";

/** A page at Stripe, or the details for the card form on this site. */
export type StripeCheckoutResult =
  | { checkoutUrl: string; orderId?: string; card?: undefined }
  | { card: StripeCardFormDetails; orderId: string; checkoutUrl?: undefined };

export async function createStripeCheckout(
  details: StripeCheckoutDetails
): Promise<StripeCheckoutResult> {
  const response = await fetch("/api/payments/stripe/create-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(details),
  });
  const data = (await response.json()) as {
    orderId?: string;
    sessionId?: string;
    clientSecret?: string;
    publishableKey?: string;
    checkoutUrl?: string;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || "Could not start Stripe Checkout");
  }
  if (data.clientSecret && data.publishableKey && data.sessionId && data.orderId) {
    return {
      orderId: data.orderId,
      card: {
        clientSecret: data.clientSecret,
        publishableKey: data.publishableKey,
        sessionId: data.sessionId,
        orderId: data.orderId,
      },
    };
  }
  if (!data.checkoutUrl) {
    throw new Error(data.error || "Could not start Stripe Checkout");
  }
  return { checkoutUrl: data.checkoutUrl, orderId: data.orderId };
}

/** Makes sure the order is marked paid, then the page can show it. */
export async function finishStripeCard(sessionId: string, orderId: string) {
  // The webhook does this too: a failure here is not the buyer's problem.
  await fetch(
    `/api/payments/stripe/complete?orderId=${encodeURIComponent(orderId)}&session_id=${encodeURIComponent(sessionId)}`,
    { redirect: "manual" },
  ).catch(() => undefined);
}
