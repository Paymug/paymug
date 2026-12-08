"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  paymentLogos,
  paymentMethodPhrase,
} from "@/app/buy/[productId]/PaymentMethodLabel";
import { startPayPalSubscriptionCheckout } from "@/app/buy/[productId]/checkout-client.utils";
import { PayPalButtons } from "@/components/PayPalButtons";
import { PluginCheckoutButton } from "@/components/PluginCheckoutButton";
import { StripeCheckoutButton } from "@/components/StripeCheckoutButton";
import { Alert, Button, Select } from "@/components/ui";
import type { PaymentSwitch } from "./PaymentSwitcher.types";

/**
 * Method picker for an unpaid order, between `header` and the payment details.
 * `children` is the order's own payment screen; another choice starts a new order with that method.
 */
export function PaymentSwitcher({
  options,
  showCurrent,
  header,
  children,
}: {
  header: ReactNode;
  options?: PaymentSwitch;
  /** False when the order has no payment screen of its own, e.g. it failed. */
  showCurrent: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const methods = options
    ? [
        ...(options.paypalClientId ? [{ value: "paypal", label: "PayPal" }] : []),
        ...(options.stripe ? [{ value: "stripe", label: "Stripe" }] : []),
        ...options.plugins.map(({ id, name }) => ({ value: id, label: name })),
      ].map((method) => {
        const logo = paymentLogos[method.value];
        return {
          ...method,
          icon: logo && <HugeiconsIcon icon={logo} size={18} aria-hidden />,
        };
      })
    : [];
  const current = methods.some((method) => method.value === options?.current)
    ? options!.current
    : "";
  const [picked, setPicked] = useState(current);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  // Nothing else to choose from.
  if (!options || !methods.some((method) => method.value !== current)) {
    return (
      <>
        {header}
        {children}
      </>
    );
  }
  const { checkout, subscription } = options;
  const verb = subscription ? "Subscribe" : "Pay";
  const plugin = options.plugins.find(({ id }) => id === picked);
  const own = showCurrent && picked === current;

  async function subscribeWithPayPal() {
    setLoading(true);
    setError(undefined);
    try {
      window.location.assign(await startPayPalSubscriptionCheckout(checkout));
    } catch (checkoutError) {
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : "Could not start subscription",
      );
      setLoading(false);
    }
  }

  return (
    <>
      {header}
      <div className="mt-6 w-full text-left">
        <Select
          label="Payment method"
          name="paymentMethod"
          value={picked}
          options={[
            { value: "", label: "Choose a payment method", disabled: true },
            ...methods,
          ]}
          onValueChange={(value) => {
            setPicked(value);
            setError(undefined);
          }}
        />
      </div>
      {own || !picked ? (
        children
      ) : (
        <div className="mt-4 w-full space-y-3">
          {current && showCurrent && (
            <p className="text-sm text-muted">
              Already sent a transfer? Do not pay again.
            </p>
          )}
          {error && <Alert>{error}</Alert>}
          {picked === "stripe" && (
            <StripeCheckoutButton
              {...checkout}
              marketingOptIn={false}
              disabled={false}
              label={`${verb} with Stripe`}
            />
          )}
          {picked === "paypal" &&
            (subscription ? (
              <Button
                type="button"
                className="w-full"
                disabled={loading}
                onClick={() => void subscribeWithPayPal()}
              >
                {loading ? "Redirecting to PayPal…" : "Subscribe with PayPal"}
              </Button>
            ) : (
              <PayPalButtons
                {...checkout}
                clientId={options.paypalClientId!}
                mode={options.mode}
                currency={options.currency}
                onBeforeCapture={async () => null}
                onSuccess={(orderId) =>
                  router.push(`/checkout/success?orderId=${orderId}`)
                }
              />
            ))}
          {plugin && (
            <PluginCheckoutButton
              key={plugin.id}
              {...checkout}
              provider={plugin}
              subscription={subscription}
              label={`${verb} ${paymentMethodPhrase(plugin.name)}`}
            />
          )}
        </div>
      )}
    </>
  );
}
