export type PaymentMode = "sandbox" | "live";

export interface PaymentProviderContext {
  mode: PaymentMode;
  /** Only the environment variables the plugin declares for this mode. */
  env: Readonly<Record<string, string>>;
  /** `fetch` limited to HTTPS requests to the plugin's `allowedHosts`. */
  fetch(url: string, init?: RequestInit): Promise<Response>;
}

export interface CheckoutInput {
  orderId: string;
  productName: string;
  /** Total in hundredths of the currency unit. */
  amount: number;
  currency: string;
  customerEmail: string;
  customerName?: string;
  successUrl: string;
  cancelUrl: string;
  webhookUrl: string;
}

export interface CheckoutSession {
  /** Hosted payment page the buyer is sent to. */
  url: string;
  /** Set when the page must be opened with a form POST, in this field order. */
  fields?: Record<string, string | number>;
}

export interface SubscriptionCheckoutInput {
  /** Store it with the provider and return it from `getSubscription`. */
  recordId: string;
  productName: string;
  /** Regular charge per period, in hundredths. */
  amount: number;
  /** Discounted charge for the first `periods` payments. */
  introductory?: { amount: number; periods: number };
  currency: string;
  interval: { unit: "week" | "month" | "year"; count: number };
  trialDays: number;
  customerEmail: string;
  customerName?: string;
  successUrl: string;
  cancelUrl: string;
  webhookUrl: string;
}

export interface SubscriptionState {
  recordId: string;
  /**
   * "pending" until the buyer finishes checkout. Report "cancelled" as soon as
   * cancellation is requested, even if the paid period is still running.
   */
  status: "pending" | "active" | "suspended" | "cancelled" | "expired";
  /** Successful charges, at least all recent ones. Amounts in hundredths. */
  payments: Array<{
    id: string;
    amount: number;
    currency: string;
    /** ISO date. */
    paidAt: string;
  }>;
}

export interface SubscriptionSupport {
  /**
   * Throw when the provider cannot do what is asked (trial, introductory
   * price, interval). `reference` must stay the same for the subscription's life.
   */
  createCheckout(
    context: PaymentProviderContext,
    input: SubscriptionCheckoutInput,
  ): Promise<CheckoutSession & { reference: string }>;
  getSubscription(
    context: PaymentProviderContext,
    reference: string,
  ): Promise<SubscriptionState>;
  changeState(
    context: PaymentProviderContext,
    reference: string,
    action: "cancel" | "suspend" | "activate",
  ): Promise<void>;
}

export type PaymentWebhookEvent =
  | {
      type: "paid";
      orderId: string;
      /** Hundredths of the currency unit. */
      amount: number;
      currency: string;
      paymentId?: string;
      customerName?: string;
    }
  | { type: "failed"; orderId: string; message: string; details?: unknown }
  /** Anything changed on a subscription: start, renewal, failure, cancel. */
  | { type: "subscription"; reference: string };

export interface PaymentProviderDefinition {
  /** Lowercase letters, digits and dashes. Same as the folder `plugin-<id>`. */
  id: string;
  name: string;
  /** `required` enables checkout; `webhook` is also needed to receive events. */
  env: Record<PaymentMode, { required: string[]; webhook: string[] }>;
  /** Hosts `context.fetch` may call. */
  allowedHosts: string[];
  /** Leave out when any currency works. */
  currencies?: string[];
  /** Return a message when this total cannot be charged. */
  checkAmount?(amount: number, currency: string): string | undefined;
  createCheckout(
    context: PaymentProviderContext,
    input: CheckoutInput,
  ): Promise<CheckoutSession>;
  /**
   * Verify the sender first and throw `WebhookSignatureError` when it is wrong.
   * Return null for events that need no action.
   */
  parseWebhook(
    context: PaymentProviderContext,
    request: Request,
  ): Promise<PaymentWebhookEvent | null>;
  /** Leave out when the provider only takes one-time payments. */
  subscriptions?: SubscriptionSupport;
}

export type PaymentProviderPlugin = Readonly<PaymentProviderDefinition>;

export class WebhookSignatureError extends Error {}

export function definePaymentProvider(
  definition: PaymentProviderDefinition,
): PaymentProviderPlugin {
  return Object.freeze({ ...definition });
}
