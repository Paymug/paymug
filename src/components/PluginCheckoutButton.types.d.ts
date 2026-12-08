import type { ReactNode } from "react";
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
}
