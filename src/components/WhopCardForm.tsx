"use client";

import { useEffect, useRef, useState } from "react";
import { loadCardFormScript } from "./card-form-script.utils";
import { CardFormModal } from "./CardFormModal";
import type {
  CardFormCheckout,
  CardFormProps,
  WhopElement,
} from "./card-form.types";

/** The page around the form already pads it at the top and sides. */
const flush = { paddingTop: "0", paddingLeft: "0", paddingRight: "0" };
const sides = {
  paddingLeft: "0",
  paddingRight: "0",
  marginLeft: "0",
  marginRight: "0",
};
// Whop insets an open method's fields on a box it gives no name: pull them out.
const widen = { paddingLeft: "0", paddingRight: "0", margin: "0 -14px" };
const appearance = {
  classes: {
    "whop-Checkout": flush,
    "whop-CheckoutDetails": flush,
    "whop-CheckoutCollection": flush,
    // The card fields run full width, not inset inside a bordered box.
    "whop-PaymentMethods": { border: "none" },
    "whop-PaymentMethodRow": sides,
    "whop-PaymentMethodDetail": widen,
    "whop-PaymentDetailRegion": sides,
    "whop-PaymentCardFields": sides,
    "whop-PaymentMethod": sides,
    "whop-PaymentMethodSelected": sides,
    "whop-PaymentMethodPanel": sides,
    "whop-Card": sides,
    "whop-PaymentBillingBlock": sides,
  },
};

/** Whop's checkout element, with its own pay button. */
export function WhopCardForm({
  form,
  pageUrl,
  inline,
  onClose,
}: CardFormProps<Extract<CardFormCheckout, { kind: "whop" }>>) {
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    let element: WhopElement | undefined;
    const target = container.current;
    void loadCardFormScript("https://cdn.whop.com/elements/amber/elements.js", {
      "data-whop-elements": "",
    })
      .then(() => {
        if (!active || !target || !window.WhopElements) return;
        element = window
          .WhopElements(form.sandbox ? { environment: "sandbox" } : undefined)
          .checkout.create({
            checkoutConfiguration: form.checkoutId,
            appearance,
            // Where banks send the buyer back; Whop takes https only.
            returnUrl: form.successUrl.startsWith("https://")
              ? form.successUrl
              : undefined,
            onComplete: () => window.location.assign(form.successUrl),
          })
          // The email the order was made with: no second, different one.
          .create("checkout", {
            buyerEmail: form.email,
            lockBuyerEmail: Boolean(form.email),
          });
        element.mount(target);
      })
      .catch((loadError: Error) => {
        if (active) setError(loadError.message);
      });
    return () => {
      active = false;
      element?.unmount?.();
      target?.replaceChildren();
    };
  }, [form.checkoutId, form.email, form.sandbox, form.successUrl]);

  return (
    <CardFormModal
      providerName="Whop"
      pageUrl={pageUrl}
      inline={inline}
      error={error}
      onClose={onClose}
    >
      <div ref={container} className="min-h-40" />
    </CardFormModal>
  );
}
