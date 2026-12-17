import type { ReactNode } from "react";
import type { CheckoutDisplay } from "@/lib/checkout-display.types";
import type { CheckoutCustomData } from "@/lib/checkout-custom-data.types";

export interface StripeCheckoutDetails {
  productId: string;
  customAmount?: number;
  custom?: CheckoutCustomData;
  customerEmail: string;
  customerName?: string;
  githubUsername?: string;
  discountCode?: string;
  affiliateCode?: string;
  marketingOptIn: boolean;
  /** Asks for the card form on this site. Stripe may still send a page. */
  embedded?: boolean;
}

export interface StripeCheckoutButtonProps extends StripeCheckoutDetails {
  disabled: boolean;
  label?: ReactNode;
  variant?: "primary" | "outline";
  /** The seller's saved choice for Stripe. */
  display?: CheckoutDisplay;
  /** The buyer is paying in another tab, or gave up on it. */
  onWaiting?(waiting: boolean): void;
}
