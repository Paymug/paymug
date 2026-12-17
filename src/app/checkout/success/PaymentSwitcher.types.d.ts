import type { CheckoutDisplays } from "@/lib/checkout-display.types";
import type { CheckoutCustomData } from "@/lib/checkout-custom-data.types";

export interface PaymentSwitch {
  /** The method the order was started with. */
  current: string;
  paypalClientId?: string;
  stripe: boolean;
  plugins: Array<{
    id: string;
    name: string;
    transfer: boolean;
    cardForm: boolean;
  }>;
  displays: CheckoutDisplays;
  subscription: boolean;
  mode: "sandbox" | "live";
  currency: string;
  checkout: {
    productId: string;
    customAmount?: number;
    custom?: CheckoutCustomData;
    customerEmail: string;
    customerName?: string;
    discountCode?: string;
  };
}
