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
  /** Other payment buttons are shown too, so name the method. */
  several?: boolean;
  subscription?: boolean;
}
