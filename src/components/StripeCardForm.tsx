"use client";

import { useEffect, useRef, useState } from "react";
import { loadCardFormScript } from "./card-form-script.utils";
import { CardFormModal } from "./CardFormModal";
import { successPagePath } from "./embed-bridge.utils";
import { finishStripeCard } from "./stripe-checkout-button.utils";
import type {
  StripeCardFormDetails,
  StripeEmbeddedCheckout,
} from "./card-form.types";

/** Stripe's own card form (with Apple Pay and Google Pay), on this site. */
export function StripeCardForm({
  card,
  inline,
  onClose,
}: {
  card: StripeCardFormDetails;
  inline?: boolean;
  onClose?(): void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    let active = true;
    let checkout: StripeEmbeddedCheckout | undefined;
    const target = container.current;
    void loadCardFormScript("https://js.stripe.com/v3/")
      .then(async () => {
        if (!active || !target || !window.Stripe) return;
        checkout = await window.Stripe(card.publishableKey).initEmbeddedCheckout({
          clientSecret: card.clientSecret,
          onComplete: () => {
            setPaid(true);
            void finishStripeCard(card.sessionId, card.orderId).then(() =>
              window.location.assign(successPagePath(card.orderId)),
            );
          },
        });
        if (active) checkout.mount(target);
        else checkout.destroy();
      })
      .catch((loadError: Error) => {
        if (active) setError(loadError.message);
      });
    return () => {
      active = false;
      checkout?.destroy();
      target?.replaceChildren();
    };
  }, [card]);

  return (
    <CardFormModal
      providerName="Stripe"
      inline={inline}
      busy={paid}
      error={error}
      onClose={onClose}
    >
      <div ref={container} className="min-h-40" />
    </CardFormModal>
  );
}
