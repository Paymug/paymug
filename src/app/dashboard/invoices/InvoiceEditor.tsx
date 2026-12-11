"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { InvoiceDocument } from "@/app/invoices/InvoiceDocument";
import { Alert, Button, Select } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import {
  convertInvoice,
  getInvoiceCharge,
  listInvoiceConversions,
} from "@/lib/invoice-charge.utils";
import type { Invoice } from "@/lib/invoices.types";
import { priceInvoiceLine } from "@/lib/manual-invoice-lines.utils";
import { CustomerFields } from "./CustomerFields";
import { InvoiceItemMenu } from "./InvoiceItemMenu";
import { InvoiceItemSettings } from "./InvoiceItemSettings";
import { InvoicePaymentPreview } from "./InvoicePaymentPreview";
import type { InvoiceEditorProps, InvoiceLineDraft } from "./invoices.types";
import { sendInvoice } from "./invoices.utils";

const emptyLine: InvoiceLineDraft = {
  productId: "",
  quantity: "1",
  options: {},
};

export function InvoiceEditor({
  invoice,
  currency: defaultCurrency,
  customers,
  products,
  paymentMethods,
  rates,
  storeCurrency,
  storeName,
  storeLogoImageUrl,
  issuedAt,
  environment,
}: InvoiceEditorProps) {
  const router = useRouter();
  const [lines, setLines] = useState<InvoiceLineDraft[]>(
    () =>
      invoice?.lines.map((line) => ({
        productId: line.productId || "",
        quantity: String(line.quantity),
        options: line.options || {},
      })) ?? [],
  );
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [customer, setCustomer] = useState({
    email: invoice?.customerEmail ?? "",
    name: invoice?.customerName ?? "",
  });
  const [paymentMethod, setPaymentMethod] = useState(
    invoice?.paymentMethod ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productOf = (id: string) => products.find((item) => item.id === id);
  const priced = lines.map((line) =>
    priceInvoiceLine(
      { ...line, quantity: Number(line.quantity) || 0 },
      productOf(line.productId),
      invoice,
    ),
  );
  const body = {
    lines: lines.map((line, index) => ({
      productId: line.productId,
      quantity: Number(line.quantity),
      options: priced[index]?.line.options ?? line.options,
    })),
    customerEmail: customer.email,
    customerName: customer.name,
    paymentMethod,
  };
  const changed =
    !invoice ||
    JSON.stringify(body) !==
      JSON.stringify({
        lines: invoice.lines.map((line) => ({
          productId: line.productId || "",
          quantity: line.quantity,
          options: line.options || {},
        })),
        customerEmail: invoice.customerEmail,
        customerName: invoice.customerName,
        paymentMethod: invoice.paymentMethod,
      });
  const paid = invoice?.status === "paid";

  const currency =
    priced.find(Boolean)?.currency ?? invoice?.currency ?? defaultCurrency;
  const shownItems = paid
    ? invoice.lines.map((line) => ({
        ...line,
        amount: line.quantity * line.unitAmount,
      }))
    : priced.flatMap((item) =>
        item
          ? [{ ...item.line, amount: item.line.quantity * item.line.unitAmount }]
          : [],
      );
  const total = shownItems.reduce((sum, item) => sum + item.amount, 0);
  const preview: Invoice = {
    id: invoice?.id ?? "draft",
    number: invoice?.number ?? "Draft",
    status: invoice?.status ?? "pending",
    issuedAt,
    paidAt: invoice?.paidAt,
    storeName,
    storeLogoImageUrl,
    customerName: customer.name || customer.email || "No customer yet",
    customerEmail: customer.email,
    items: shownItems,
    currency,
    subtotal: total,
    discountAmount: 0,
    transactionFeeAmount: 0,
    adjustmentAmount: 0,
    total,
    gateway: "manual",
    environment,
    manual: true,
  };

  const conversions = listInvoiceConversions(currency, rates, storeCurrency);
  const methods = paymentMethods.map((method) => ({
    ...method,
    charge: getInvoiceCharge(total, currency, method.currencies, conversions),
  }));
  const picked =
    methods.find((method) => method.id === paymentMethod && method.charge) ??
    methods.find((method) => method.charge);
  const shownMethod = picked?.charge && { ...picked, charge: picked.charge };

  const shownInvoice = convertInvoice(preview, shownMethod?.charge);
  const methodOptions = methods.map(({ id, name, charge }) => ({
    value: id,
    label: !charge
      ? `${name} (add a currency rate)`
      : charge.converted
        ? `${name} (${formatMoney(charge.amount, charge.currency)})`
        : name,
    disabled: !charge,
  }));

  // One currency per invoice, set by the other items.
  const otherCurrency = priced.find(
    (item, index) => item && index !== openIndex,
  )?.currency;

  function closeItem() {
    // An item left without a product is dropped.
    setLines((current) => current.filter((line) => line.productId));
    setOpenIndex(null);
  }

  async function send(payload: object) {
    setSaving(true);
    setError(null);
    try {
      const data = await sendInvoice(
        invoice
          ? `/api/invoices/${encodeURIComponent(invoice.id)}`
          : "/api/invoices",
        invoice ? "PATCH" : "POST",
        payload,
      );
      if (!invoice && data?.invoice) {
        router.replace(`/dashboard/invoices/${data.invoice.id}`);
      }
      router.refresh();
      if (invoice) setSaving(false);
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Could not save",
      );
      setSaving(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(body);
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-3xl space-y-4">
          <Link
            href="/dashboard/invoices"
            className="inline-block text-sm font-medium text-[#696978] hover:underline"
          >
            ← Back to invoices
          </Link>
          <InvoiceDocument
            invoice={shownInvoice}
            summary={[
              [
                "Subtotal",
                formatMoney(shownInvoice.subtotal, shownInvoice.currency),
              ],
            ]}
            payment={
              !paid && (
                <InvoicePaymentPreview
                  method={shownMethod}
                  hasCustomer={Boolean(customer.email)}
                  options={methodOptions}
                  onSelect={setPaymentMethod}
                />
              )
            }
          />
        </div>
      </div>
      <aside className="space-y-4 bg-white p-5 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        {openIndex !== null && lines[openIndex] ? (
          <InvoiceItemSettings
            line={lines[openIndex]}
            savedName={priced[openIndex]?.line.description}
            products={products.filter(
              (item) => !otherCurrency || item.currency === otherCurrency,
            )}
            onChange={(next) =>
              setLines((current) =>
                current.map((line, at) => (at === openIndex ? next : line)),
              )
            }
            onBack={closeItem}
            onRemove={() => {
              setLines((current) =>
                current.filter((_, at) => at !== openIndex),
              );
              setOpenIndex(null);
            }}
          />
        ) : (
          <>
            {invoice && (
              <a
                href={`/invoices/${encodeURIComponent(invoice.id)}`}
                className="inline-block text-sm font-semibold hover:underline"
              >
                View, print or download
              </a>
            )}
            {paid ? (
              <p className="text-sm text-[#8b8ba3]">
                Paid invoices cannot be changed.
              </p>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <InvoiceItemMenu
                  items={shownItems}
                  currency={currency}
                  onOpen={setOpenIndex}
                  onAdd={() => {
                    setLines((current) => [...current, emptyLine]);
                    setOpenIndex(lines.length);
                  }}
                />
                <CustomerFields
                  customers={customers}
                  email={customer.email}
                  name={customer.name}
                  onChange={(email, name) => setCustomer({ email, name })}
                />
                <Select
                  label="Payment method"
                  menuClassName="w-full max-w-full"
                  value={paymentMethod}
                  options={[
                    { value: "", label: "Customer chooses" },
                    ...methodOptions,
                  ]}
                  onValueChange={setPaymentMethod}
                />
                {error && <Alert>{error}</Alert>}
                <Button type="submit" disabled={saving || !changed}>
                  {saving
                    ? "Saving…"
                    : !invoice
                      ? "Create invoice"
                      : changed
                        ? "Save changes"
                        : "Saved"}
                </Button>
                {invoice && (
                  <Button
                    type="button"
                    variant="outline"
                    className="ml-2"
                    disabled={saving || changed}
                    onClick={() => {
                      if (window.confirm(`Mark ${invoice.number} as paid?`)) {
                        void send({ status: "paid" });
                      }
                    }}
                  >
                    Mark as paid
                  </Button>
                )}
              </form>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
