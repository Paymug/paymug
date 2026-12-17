"use client";

import { useState } from "react";
import { PaymentMethodLogo } from "@/app/buy/[productId]/PaymentMethodLabel";
import { Alert, Button } from "./ui";
import { createStripeCheckout } from "./stripe-checkout-button.utils";
import type { StripeCheckoutButtonProps } from "./StripeCheckoutButton.types";
import { openCheckout } from "./plugin-checkout-button.utils";
import { openPaymentTab } from "./payment-tab.utils";
import { PaymentWaiting } from "./PaymentWaiting";
import { StripeCardForm } from "./StripeCardForm";
import type { StripeCardFormDetails } from "./card-form.types";

export function StripeCheckoutButton({
  disabled,
  label = "Pay securely with Stripe",
  variant = "primary",
  display,
  onWaiting,
  ...details
}: StripeCheckoutButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [waitingFor, setWaitingFor] = useState<string>();
  const [card, setCard] = useState<StripeCardFormDetails>();
  // Both show Stripe's form here; they differ in where it sits.
  const onPage = display === "inline" || display === "popup";

  function wait(orderId: string | undefined) {
    setWaitingFor(orderId);
    onWaiting?.(Boolean(orderId));
  }

  async function checkout() {
    setLoading(true);
    setError(null);
    const tab = openPaymentTab(display);
    try {
      const session = await createStripeCheckout({
        ...details,
        embedded: onPage || undefined,
      });
      if (session.card) {
        setCard(session.card);
        setLoading(false);
        return;
      }
      openCheckout(session, tab);
      if (tab) {
        wait(session.orderId);
        setLoading(false);
      }
    } catch (checkoutError) {
      tab?.close();
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : "Could not start Stripe Checkout"
      );
      setLoading(false);
    }
  }

  if (waitingFor) {
    return (
      <PaymentWaiting orderId={waitingFor} onCancel={() => wait(undefined)} />
    );
  }

  if (card && display === "inline") {
    return <StripeCardForm inline card={card} />;
  }

  return (
    <div className="space-y-2">
      {card && (
        <StripeCardForm card={card} onClose={() => setCard(undefined)} />
      )}
      {error && <Alert>{error}</Alert>}
      <Button
        type="button"
        variant={variant}
        className={
          variant === "outline"
            ? "h-12 w-full !border !border-[#d6d6de] bg-white"
            : "w-full"
        }
        disabled={disabled || loading}
        onClick={checkout}
      >
        {!loading && <PaymentMethodLogo id="stripe" size={20} />}
        {loading ? "Opening Stripe…" : label}
      </Button>
    </div>
  );
}
