/** Decides where a plugin shows up: "payment" plugins are in Payments settings. */
export type PluginType = "payment";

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
  /**
   * The provider's id for this payment. Set it when webhooks name the payment
   * that way instead of by `orderId`; the app saves it on the order.
   */
  paymentId?: string;
  /**
   * Set to show the card form on this site instead of sending the buyer to
   * `url`. The app must know the `kind`.
   */
  embed?:
    | { kind: "vezmo"; token: string }
    | {
        kind: "whop";
        checkoutId: string;
        sandbox: boolean;
        /** Fills and locks the form's email field. */
        email?: string;
      };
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

/**
 * A value the seller types on the Payments settings page, saved per store.
 * For things buyers may see, such as bank details. Secrets stay in `env`.
 */
export interface PluginSettingField {
  key: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  help?: string;
}

export type PluginSettings = Readonly<Record<string, string>>;

/** For transfer providers that sell subscriptions: add to `settings`. */
export const REMINDER_DAYS_FIELD: PluginSettingField = {
  key: "reminderDays",
  label: "Renewal reminder days",
  placeholder: "3, 0",
  help: "Days before a subscription ends to email the pay link. 0 is the last day. Empty means 3, 0.",
};

export const MAX_REMINDER_DAYS = 60;

export function parseReminderDays(value: string | undefined): number[] {
  const days = (value || "")
    .split(",")
    .filter((part) => part.trim())
    .map(Number)
    .filter(
      (day) => Number.isInteger(day) && day >= 0 && day <= MAX_REMINDER_DAYS,
    );
  return days.length ? [...new Set(days)] : [3, 0];
}

/** Bank or similar transfers: the buyer pays by hand from the order page. */
export interface TransferSupport {
  /** Return a message when these settings cannot take this payment. */
  unavailable?(
    settings: PluginSettings,
    total: { amount: number; currency: string },
  ): string | undefined;
  /** Where to send the money. The app adds the amount and the reference. */
  details(settings: PluginSettings): Array<{ label: string; value: string }>;
  /**
   * Image of a scan-to-pay code that already holds the amount and reference.
   * Must be an HTTPS address on `allowedHosts`. The app asks once per order.
   */
  qrCode?(
    context: PaymentProviderContext,
    settings: PluginSettings,
    payment: { amount: number; currency: string; reference: string },
  ): Promise<string | undefined>;
  /**
   * Set to sell subscriptions. Nothing is charged automatically: the app emails
   * a pay link on these days before each period ends.
   */
  renewals?: {
    reminderDays(settings: PluginSettings): number[];
  };
}

/** The order's id, or the `paymentId` returned by `createCheckout`. */
export type PaymentOrderKey =
  | { orderId: string; providerPaymentId?: never }
  | { orderId?: never; providerPaymentId: string };

export type PaymentWebhookEvent =
  | (PaymentOrderKey & {
      type: "paid";
      /** Hundredths of the currency unit. */
      amount: number;
      currency: string;
      paymentId?: string;
      customerName?: string;
    })
  | (PaymentOrderKey & { type: "failed"; message: string; details?: unknown })
  /**
   * Money arrived by transfer. The app finds the order by the reference it
   * gave the buyer, so pass along every piece of text the payer could have typed.
   */
  | {
      type: "transfer";
      paymentId: string;
      /** Hundredths of the currency unit. */
      amount: number;
      currency: string;
      reference: string;
    }
  /** Anything changed on a subscription: start, renewal, failure, cancel. */
  | {
      type: "subscription";
      reference: string;
      /** False: update status only, leave charges and their emails to a later event. Default true. */
      recordCharges?: boolean;
    };

/** Money text or number to hundredths. */
export function parsePaymentAmountCents(
  value: string | number | null | undefined,
): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return undefined;
  return Math.round(amount * 100);
}

/** The provider's public rate, to prefill the seller's transaction fee. */
export interface TypicalFee {
  /** Hundredths of a percent: 290 is 2.9%. */
  percent: number;
  /** Hundredths of `currency`. */
  fixed: number;
  currency: string;
}

export interface PaymentProviderDefinition {
  /** Lowercase letters, digits and dashes. Same as the folder `plugin-<id>`. */
  id: string;
  name: string;
  /** What buyers see when `name` means nothing to them, e.g. "Bank transfer". */
  checkoutName?: string;
  /** `required` enables checkout; `webhook` is also needed to receive events. */
  env: Record<
    PaymentMode,
    {
      required: string[];
      webhook: string[];
      /** Extras that switch on more features. */
      optional?: string[];
    }
  >;
  /** Hosts `context.fetch` may call. */
  allowedHosts: string[];
  typicalFee?: TypicalFee;
  /** Leave out when any currency works. */
  currencies?: string[];
  /** Return a message when this total cannot be charged. */
  checkAmount?(amount: number, currency: string): string | undefined;
  /** Seller-filled values. Checkout stays off until the required ones are set. */
  settings?: PluginSettingField[];
  /** Short instructions shown to the seller next to the webhook URL. */
  setupSteps?: string[];
  /** Hosted payment page. A provider has this or `transfer`. */
  createCheckout?(
    context: PaymentProviderContext,
    input: CheckoutInput,
  ): Promise<CheckoutSession>;
  transfer?: TransferSupport;
  /**
   * Verify the sender first and throw `WebhookSignatureError` when it is wrong.
   * Return null for events that need no action.
   */
  parseWebhook(
    context: PaymentProviderContext,
    request: Request,
  ): Promise<PaymentWebhookEvent | PaymentWebhookEvent[] | null>;
  /**
   * Have the provider send its own signed test event to `webhookUrl` and say
   * whether it was accepted. Only called in sandbox.
   */
  testWebhook?(
    context: PaymentProviderContext,
    settings: PluginSettings,
    input: { webhookUrl: string },
  ): Promise<{ ok: boolean; message: string }>;
  /** Its checkouts return `embed`, so the card form can sit on the page. */
  cardForm?: boolean;
  /**
   * Add `webhookUrl` to the seller's account and return the signing secret.
   * The app saves it and fills the mode's first `webhook` variable with it.
   */
  setupWebhook?(
    context: PaymentProviderContext,
    input: { webhookUrl: string },
  ): Promise<{ secret: string }>;
  /** Leave out when the provider only takes one-time payments. */
  subscriptions?: SubscriptionSupport;
}

/**
 * PayPal and Stripe: always part of the build. The plugin holds their identity,
 * keys and API calls; their checkout screens and webhooks are still in the app.
 */
export type BuiltInProviderDefinition = Pick<
  PaymentProviderDefinition,
  | "id"
  | "name"
  | "env"
  | "allowedHosts"
  | "typicalFee"
  | "currencies"
  | "settings"
  | "setupSteps"
> & {
  /** Its checkout can also show the card form on this site. */
  embeddedCheckout?: boolean;
  createCheckout?: never;
  transfer?: never;
  subscriptions?: never;
};

/** A provider whose checkout runs through this kit. */
export type ExternalProviderPlugin = Readonly<
  PaymentProviderDefinition & { type: "payment"; builtIn: false }
>;

export type PaymentProviderPlugin =
  | ExternalProviderPlugin
  | Readonly<BuiltInProviderDefinition & { type: "payment"; builtIn: true }>;

/** Any installed plugin. Add new kinds to this union. */
export type Plugin = PaymentProviderPlugin;

export class WebhookSignatureError extends Error {}

export function definePaymentProvider(
  definition: PaymentProviderDefinition,
): ExternalProviderPlugin {
  if (Boolean(definition.createCheckout) === Boolean(definition.transfer)) {
    throw new Error(`${definition.id} needs createCheckout or transfer, not both`);
  }
  return Object.freeze({
    ...definition,
    type: "payment" as const,
    builtIn: false as const,
  });
}

export function defineBuiltInPaymentProvider(
  definition: BuiltInProviderDefinition,
): PaymentProviderPlugin {
  return Object.freeze({
    ...definition,
    type: "payment" as const,
    builtIn: true as const,
  });
}
