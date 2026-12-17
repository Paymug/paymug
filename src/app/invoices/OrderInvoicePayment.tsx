"use client";

import { useState } from "react";
import { PaymentMethodHeading } from "./PaymentMethodHeading";

/** Payment part of an order invoice: pick a method, then pay at checkout. */
export function OrderInvoicePayment({
  methods,
  payHref,
  amount,
  payable,
}: {
  /** The order's own method first. */
  methods: { id: string; name: string }[];
  payHref: string;
  amount: string;
  /** False for the seller, who only looks. */
  payable: boolean;
}) {
  const [method, setMethod] = useState(methods[0].id);
  const selected = methods.find((item) => item.id === method) ?? methods[0];
  return (
    <section className="mt-8 border-t border-[#e8e8ee] pt-5 text-sm print:hidden">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <PaymentMethodHeading
            value={selected.id}
            name={selected.name}
            options={methods.map(({ id, name }) => ({ value: id, label: name }))}
            onSelect={setMethod}
          />
          <p className="text-[#696978]">Amount due: {amount}</p>
        </div>
        {payable && (
          <a
            href={`${payHref}?method=${encodeURIComponent(selected.id)}`}
            className="rounded-lg bg-[#ffd84d] px-4 py-2 text-sm font-semibold text-[#2a2a33] transition hover:bg-[#ffcf1f]"
          >
            Pay with {selected.name}
          </a>
        )}
      </div>
    </section>
  );
}
