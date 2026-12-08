import type { PayPalMode } from "@/lib/types";

export function getNextEnvironment(environment: PayPalMode): PayPalMode {
  return environment === "live" ? "sandbox" : "live";
}

export function getUnavailableEnvironmentMessage(
  environment: PayPalMode
): string {
  return environment === "live"
    ? "Payments are not set up for Live mode yet."
    : "Payments are not set up for Test mode yet.";
}

export function getActiveEnvironmentError(
  environment: PayPalMode,
  isAvailable: boolean
): string | null {
  return isAvailable ? null : getUnavailableEnvironmentMessage(environment);
}
