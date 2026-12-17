"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Select } from "@/components/ui";
import type { CheckoutDisplay } from "@/lib/checkout-display.types";
import type {
  CheckoutDisplayFormProps,
  ProviderFeeResponse,
} from "./page.types";
import {
  fetchProviderFee,
  savePluginSettings,
} from "./payment-provider.utils";

/** Stands for nothing saved, where screens differ by default. */
const AUTOMATIC = "automatic";

/** How this provider opens at checkout. Hidden when there is no choice. */
export function CheckoutDisplayForm({ id, name }: CheckoutDisplayFormProps) {
  const [data, setData] = useState<ProviderFeeResponse>();
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void fetchProviderFee(id)
      .then((loaded) => {
        setData(loaded);
        // Stripe goes to its own page until the seller picks a card form.
        const hasCardForm =
          loaded.displayOptions.includes("inline") && id !== "stripe";
        setValue(loaded.display ?? (hasCardForm ? AUTOMATIC : "same_tab"));
      })
      // The fee form above already reports a failed load.
      .catch(() => {});
  }, [id]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await savePluginSettings(id, {
        display: value === AUTOMATIC ? null : value,
      });
      setSaved(true);
    } catch (saveError) {
      setError((saveError as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!data?.displayOptions.length) return null;

  const labels: Record<CheckoutDisplay, string> = {
    inline: "Card form on the page",
    popup: "Card form in a pop-up",
    same_tab: `${name}'s page, same tab`,
    new_tab: `${name}'s page, new tab`,
  };
  const options = data.displayOptions.map((option) => ({
    value: option as string,
    label: labels[option],
  }));
  if (data.displayOptions.includes("inline") && id !== "stripe") {
    options.unshift({
      value: AUTOMATIC,
      label: "Default: on the checkout page, pop-up on invoices",
    });
  }

  return (
    <section className="mt-4 rounded-2xl border border-[#e8e8ee] bg-white p-5 sm:p-6">
      <h2 className="text-base font-medium text-[#333]">How it opens</h2>
      <p className="mb-4 mt-1 text-sm text-[#85859d]">
        {id === "paypal"
          ? "For subscriptions only. One-time payments always use PayPal's own buttons."
          : `What buyers see when they pay with ${name}.`}
      </p>
      <form onSubmit={submit} className="space-y-4">
        <Select
          label="Open payment as"
          name="checkoutDisplay"
          value={value}
          onValueChange={(next) => {
            setValue(next);
            setSaved(false);
          }}
          options={options}
        />
        {id === "stripe" && (value === "inline" || value === "popup") && (
          <p className="text-sm text-muted">
            Needs the Stripe publishable key in the environment. Without it,
            buyers go to Stripe&apos;s page. Invoices always use Stripe&apos;s
            page.
          </p>
        )}
        {value === "same_tab" && (
          <p className="text-sm text-muted">
            In the embed, same tab takes the buyer off your website.
          </p>
        )}
        {error && <Alert>{error}</Alert>}
        {saved && <Alert variant="success">Saved.</Alert>}
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </form>
    </section>
  );
}
