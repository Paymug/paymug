import type { CheckoutSession } from "@paymug/plugin-sdk";

type Embed = NonNullable<CheckoutSession["embed"]>;

export type CardFormCheckout = Embed & {
  /** Where the buyer goes once the payment is made. */
  successUrl: string;
};

export interface CardFormProps<Form = CardFormCheckout> {
  form: Form;
  /** The provider's own payment page, for when the form cannot load. */
  pageUrl?: string;
  /** Part of the page, instead of a pop-up over it. */
  inline?: boolean;
  onClose?(): void;
}

export interface CardFormModalProps {
  providerName: string;
  /** Left out when the provider has no page to fall back to. */
  pageUrl?: string;
  error?: string;
  /** True while money is moving, so the buyer cannot close. */
  busy?: boolean;
  inline?: boolean;
  onClose?(): void;
  children: import("react").ReactNode;
}

export interface VezmoEmbed {
  mount(
    selector: HTMLElement,
    options: { clientToken: string; height?: number },
  ): VezmoEmbed;
  on(event: string, listener: (data: { message?: string }) => void): VezmoEmbed;
  pay(): void;
  unmount(): void;
}

export interface WhopElement {
  mount(target: HTMLElement): void;
  unmount?(): void;
}

export interface WhopInstance {
  checkout: {
    create(options: {
      checkoutConfiguration: string;
      appearance?: { classes: Record<string, Record<string, string>> };
      returnUrl?: string;
      onComplete?(): void;
    }): {
      create(
        type: "checkout",
        options?: { buyerEmail?: string; lockBuyerEmail?: boolean },
      ): WhopElement;
    };
  };
}

/** Stripe's card form, made with a session's client secret. */
export interface StripeEmbeddedCheckout {
  mount(target: HTMLElement): void;
  destroy(): void;
}

export interface StripeCardFormDetails {
  clientSecret: string;
  publishableKey: string;
  sessionId: string;
  orderId: string;
}

declare global {
  interface Window {
    Stripe?: (publishableKey: string) => {
      initEmbeddedCheckout(options: {
        clientSecret: string;
        onComplete?(): void;
      }): Promise<StripeEmbeddedCheckout>;
    };
    Vezmo?: () => VezmoEmbed;
    WhopElements?: (options?: { environment?: "sandbox" }) => WhopInstance;
  }
}
