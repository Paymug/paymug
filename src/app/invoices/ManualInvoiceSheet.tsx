"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/format";
import { convertInvoice } from "@/lib/invoice-charge.utils";
import type { PayableInvoiceMethod } from "@/lib/invoice-payments.types";
import type { Invoice } from "@/lib/invoices.types";
import { InvoiceDocument } from "./InvoiceDocument";
import { InvoicePayment } from "./InvoicePayment";

const subtotal = (invoice: Invoice): [string, string][] => [
  ["Subtotal", formatMoney(invoice.subtotal, invoice.currency)],
];

/**
 * On screen the invoice follows the picked method. Print keeps the seller's
 * pick, which the printed instructions are written for.
 */
export function ManualInvoiceSheet({
  invoice,
  methods,
  checkoutUrl,
}: {
  invoice: Invoice;
  /** The seller's pick first. */
  methods: PayableInvoiceMethod[];
  checkoutUrl: string;
}) {
  const [method, setMethod] = useState(methods[0].id);
  const selected = methods.find((item) => item.id === method) ?? methods[0];
  const shown = convertInvoice(invoice, selected.charge);
  const printed = convertInvoice(invoice, methods[0].charge);

  return (
    <>
      <div className="print:hidden">
        <InvoiceDocument
          invoice={shown}
          summary={subtotal(shown)}
          payment={
            <InvoicePayment
              // Each method starts over: an open card form is the last one's.
              key={selected.id}
              checkoutUrl={checkoutUrl}
              methods={methods}
              selected={selected}
              onSelect={setMethod}
              payable={Boolean(invoice.customerEmail)}
            />
          }
        />
      </div>
      <div className="hidden print:block">
        <InvoiceDocument invoice={printed} summary={subtotal(printed)} />
      </div>
    </>
  );
}
