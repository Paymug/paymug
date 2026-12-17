import type { ReactNode } from "react";
import type { CheckoutDisplay } from "@/lib/checkout-display.types";
import type { CheckoutCustomData } from "@/lib/checkout-custom-data.types";

export interface PluginCheckoutButtonProps {
  provider: { id: string; name: string; transfer?: boolean };
  productId: string;
  customAmount?: number;
  custom?: CheckoutCustomData;
  customerEmail: string;
  customerName?: string;
  discountCode?: string;
  affiliateCode?: string;
  marketingOptIn?: boolean;
  disabled?: boolean;
  subscription?: boolean;
  /** Replaces the default wording. */
  label?: ReactNode;
  variant?: "primary" | "outline";
  /** The seller's saved choice for this method. */
  display?: CheckoutDisplay;
  /** The buyer is paying in another tab, or gave up on it. */
  onWaiting?(waiting: boolean): void;
}
