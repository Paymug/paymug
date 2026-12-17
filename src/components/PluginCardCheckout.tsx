"use client";

import { useEffect, useRef, useState } from "react";
import { CardForm } from "./CardForm";
import { useCheckoutUpdating } from "./checkout-updating.utils";
import type { CardFormCheckout } from "./card-form.types";
import { createPluginCheckout } from "./plugin-checkout-button.utils";
import type { PluginCheckoutButtonProps } from "./PluginCheckoutButton.types";
import { Alert, Button } from "./ui";

/** Long enough for the buyer to stop typing before an order is made. */
const SETTLE_MS = 1500;

/** The provider's card form on the checkout page itself. */
export function PluginCardCheckout({
  provider,
  disabled,
  label: _label,
  variant: _variant,
  display: _display,
  onWaiting: _onWaiting,
  ...details
}: PluginCheckoutButtonProps) {
  // The form belongs to these details: a change needs a new checkout.
  const key = JSON.stringify(details);
  const [result, setResult] = useState<{
    key: string;
    form?: CardFormCheckout;
    pageUrl?: string;
    error?: string;
  }>();
  const [attempt, setAttempt] = useState(0);
  const loaded = useRef<string>(undefined);
  const updating = useCheckoutUpdating();

  useEffect(() => {
    if (disabled || loaded.current === key) return;
    let active = true;
    const timer = setTimeout(() => {
      createPluginCheckout(provider.id, JSON.parse(key))
        .then((session) => {
          if (!active) return;
          if (!session.embed) throw new Error("Could not load the card form");
          loaded.current = key;
          setResult({ key, form: session.embed, pageUrl: session.checkoutUrl });
        })
        .catch((error: Error) => {
          if (active) setResult({ key, error: error.message });
        });
    }, SETTLE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [attempt, disabled, key, provider.id]);

  if (updating) {
    return (
      <p className="py-6 text-center text-sm text-muted">Updating price…</p>
    );
  }
  if (disabled) {
    return (
      <p className="rounded-lg bg-[#f7f7f8] px-3 py-2 text-center text-sm text-muted">
        Enter your details above to pay by card.
      </p>
    );
  }
  if (result?.key === key && result.form && result.pageUrl) {
    return (
      <CardForm
        key={key}
        inline
        form={result.form}
        pageUrl={result.pageUrl}
      />
    );
  }
  if (result?.key === key && result.error) {
    return (
      <div className="space-y-2">
        <Alert>{result.error}</Alert>
        <Button
          type="button"
          className="w-full"
          onClick={() => {
            setResult(undefined);
            setAttempt((count) => count + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  return (
    <p className="py-6 text-center text-sm text-muted">Loading card form…</p>
  );
}
