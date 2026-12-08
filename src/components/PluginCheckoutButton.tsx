"use client";

import { useState } from "react";
import { Alert, Button } from "./ui";
import {
  createPluginCheckout,
  openCheckout,
} from "./plugin-checkout-button.utils";
import type { PluginCheckoutButtonProps } from "./PluginCheckoutButton.types";

export function PluginCheckoutButton({
  provider,
  disabled,
  several,
  ...details
}: PluginCheckoutButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkout() {
    setLoading(true);
    setError(null);
    try {
      openCheckout(await createPluginCheckout(provider.id, details));
    } catch (checkoutError) {
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : "Could not start checkout"
      );
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      {error && <Alert>{error}</Alert>}
      <Button
        type="button"
        className="w-full bg-accent hover:bg-accent-hover"
        disabled={disabled || loading}
        onClick={checkout}
      >
        {provider.transfer
          ? loading
            ? "Opening…"
            : several
              ? `Continue with ${provider.name}`
              : "Continue"
          : loading
            ? `Opening ${provider.name}…`
            : `${details.subscription ? "Subscribe" : "Pay"} with ${provider.name}`}
      </Button>
    </div>
  );
}
