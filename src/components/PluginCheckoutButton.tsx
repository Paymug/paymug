"use client";

import { useState } from "react";
import { PaymentMethodLogo } from "@/app/buy/[productId]/PaymentMethodLabel";
import { Alert, Button } from "./ui";
import {
  createPluginCheckout,
  openCheckout,
} from "./plugin-checkout-button.utils";
import type { PluginCheckoutButtonProps } from "./PluginCheckoutButton.types";
import { CardForm } from "./CardForm";
import type { CardFormCheckout } from "./card-form.types";
import { opensProviderPage } from "@/lib/checkout-display.utils";
import { openPaymentTab } from "./payment-tab.utils";
import { PaymentWaiting } from "./PaymentWaiting";

export function PluginCheckoutButton({
  provider,
  disabled,
  label,
  variant = "primary",
  display,
  onWaiting,
  ...details
}: PluginCheckoutButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState<{ form: CardFormCheckout; pageUrl: string }>();

  const [waitingFor, setWaitingFor] = useState<string>();

  function wait(orderId: string | undefined) {
    setWaitingFor(orderId);
    onWaiting?.(Boolean(orderId));
  }

  async function checkout() {
    setLoading(true);
    setError(null);
    const tab = openPaymentTab(display);
    try {
      const session = await createPluginCheckout(provider.id, details);
      if (session.embed && !opensProviderPage(display)) {
        setCard({ form: session.embed, pageUrl: session.checkoutUrl });
      } else {
        openCheckout(session, tab);
        if (tab) {
          wait(session.orderId);
          setLoading(false);
        }
      }
    } catch (checkoutError) {
      tab?.close();
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : "Could not start checkout"
      );
      setLoading(false);
    }
  }

  if (waitingFor) {
    return (
      <PaymentWaiting orderId={waitingFor} onCancel={() => wait(undefined)} />
    );
  }

  return (
    <div className="space-y-2">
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
        {!loading && (
          <PaymentMethodLogo
            id={provider.id}
            size={20}
            transfer={provider.transfer}
          />
        )}
        {loading
          ? provider.transfer
            ? "Opening…"
            : `Opening ${provider.name}…`
          : label ??
            (provider.transfer
              ? "Continue"
              : `${details.subscription ? "Subscribe" : "Pay"} with ${provider.name}`)}
      </Button>
      {card && (
        <CardForm
          {...card}
          onClose={() => {
            setCard(undefined);
            setLoading(false);
          }}
        />
      )}
    </div>
  );
}
