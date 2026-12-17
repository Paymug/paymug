"use client";

import { useState } from "react";
import { openCheckout } from "@/components/plugin-checkout-button.utils";
import { openPaymentTab } from "@/components/payment-tab.utils";
import { PaymentWaiting } from "@/components/PaymentWaiting";
import { opensProviderPage } from "@/lib/checkout-display.utils";
import { Alert, Button } from "@/components/ui";
import { CardForm } from "@/components/CardForm";
import type { CardFormCheckout } from "@/components/card-form.types";
import { formatMoney } from "@/lib/format";
import type {
  InvoiceCheckout,
  PayableInvoiceMethod,
} from "@/lib/invoice-payments.types";
import { PaymentMethodHeading } from "./PaymentMethodHeading";

/** Payment part of a hand-made invoice, with a choice of method. */
export function InvoicePayment({
  checkoutUrl,
  methods,
  selected,
  onSelect,
  payable,
}: {
  checkoutUrl: string;
  methods: PayableInvoiceMethod[];
  selected: PayableInvoiceMethod;
  onSelect(id: string): void;
  /** False until the invoice has a customer. */
  payable: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [card, setCard] = useState<{ form: CardFormCheckout; pageUrl: string }>();
  const [waitingFor, setWaitingFor] = useState<string>();
  const amount = formatMoney(selected.charge.amount, selected.charge.currency);

  async function pay() {
    setLoading(true);
    setError(undefined);
    const tab = openPaymentTab(selected.display);
    try {
      const response = await fetch(checkoutUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method: selected.id }),
      });
      const data = (await response.json()) as Partial<InvoiceCheckout> & {
        error?: string;
      };
      if (!response.ok || !data.checkoutUrl) {
        throw new Error(data.error || "Could not start payment");
      }
      if (data.embed && !opensProviderPage(selected.display)) {
        setCard({ form: data.embed, pageUrl: data.checkoutUrl });
      } else {
        openCheckout(
          { checkoutUrl: data.checkoutUrl, fields: data.fields },
          tab,
        );
        if (tab) {
          setWaitingFor(data.orderId);
          setLoading(false);
        }
      }
    } catch (payError) {
      tab?.close();
      setError(
        payError instanceof Error ? payError.message : "Could not start payment",
      );
      setLoading(false);
    }
  }

  return (
    <section className="mt-8 border-t border-[#e8e8ee] pt-5 text-sm">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-3">
          <PaymentMethodHeading
            value={selected.id}
            name={selected.name}
            options={methods.map(({ id, name }) => ({ value: id, label: name }))}
            onSelect={onSelect}
          />
          {selected.details && payable && (
            <>
              <dl className="space-y-1">
                {[["Amount", amount], ...selected.details].map(
                  ([label, value]) => (
                    <div key={label} className="flex gap-2">
                      <dt className="text-[#696978]">{label}:</dt>
                      <dd className="min-w-0 break-all">{value}</dd>
                    </div>
                  ),
                )}
              </dl>
              <p className="text-xs text-[#85859d]">
                Press Pay first to get your payment reference.
              </p>
            </>
          )}
        </div>
        <div className="ml-auto">
          {/* A card form on the page replaces the button. */}
          {card && selected.display === "inline" ? null : waitingFor ? (
            <PaymentWaiting
              orderId={waitingFor}
              onCancel={() => setWaitingFor(undefined)}
            />
          ) : payable ? (
            <Button type="button" disabled={loading} onClick={() => void pay()}>
              {loading ? "Opening…" : `Pay with ${selected.name}`}
            </Button>
          ) : (
            <p className="text-xs text-[#85859d]">
              Assign a customer to show the Pay button.
            </p>
          )}
        </div>
      </div>
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
      {card && (
        <CardForm
          {...card}
          inline={selected.display === "inline"}
          onClose={() => {
            setCard(undefined);
            setLoading(false);
          }}
        />
      )}
    </section>
  );
}
