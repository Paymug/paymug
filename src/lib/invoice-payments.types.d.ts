import type { CheckoutDisplay } from "@/lib/checkout-display.types";
import type { CardFormCheckout } from "@/components/card-form.types";
export interface InvoicePaymentMethod {
  id: string;
  name: string;
  /** Currencies it is limited to; any when missing. */
  currencies?: string[];
  /** Where to send money, for bank transfers. */
  details?: [string, string][];
  /** The seller's saved "How it opens" choice. */
  display?: CheckoutDisplay;
}

export interface InvoiceCharge {
  amount: number;
  currency: string;
  converted: boolean;
}

/** A method that can collect a particular invoice. */
export interface PayableInvoiceMethod extends InvoicePaymentMethod {
  charge: InvoiceCharge;
}

export interface InvoicePaymentInstructions {
  title: string;
  rows: [string, string][];
}

export interface InvoiceCheckout {
  orderId?: string;
  checkoutUrl: string;
  fields?: Record<string, string | number>;
  embed?: CardFormCheckout;
}
