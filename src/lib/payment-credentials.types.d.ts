import type { PayPalMode } from "./types";

export interface PayPalCredentialConfig {
  clientId: string;
  clientSecret: string;
  mode: PayPalMode;
}

export interface StripeCredentialConfig {
  secretKey: string;
  webhookSecret?: string;
  /** Public. Needed only for the on-page card form. */
  publishableKey?: string;
  mode: PayPalMode;
}
