import type { PayPalMode } from "@/lib/types";
import type { StripeConnectionResponse } from "./page.types";

export async function fetchStripeConnection(
  mode: PayPalMode
): Promise<StripeConnectionResponse> {
  const response = await fetch(`/api/payments/stripe/connect?mode=${mode}`);
  const data = (await response.json()) as StripeConnectionResponse;
  if (!response.ok) throw new Error(data.error || "Stripe request failed");
  return data;
}

/** Lets Apple Pay and Google Pay show on this site. Returns the domain. */
export async function registerStripeDomain(mode: PayPalMode): Promise<string> {
  const response = await fetch("/api/payments/stripe/domain", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode }),
  });
  const data = (await response.json()) as { domain?: string; error?: string };
  if (!response.ok || !data.domain) {
    throw new Error(data.error || "Could not register the domain");
  }
  return data.domain;
}
