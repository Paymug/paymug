import type { ReactNode } from "react";
import { formatMoney } from "@/lib/format";
import type { Invoice } from "@/lib/invoices.types";

const statusClass: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700",
  pending: "bg-amber-50 text-amber-700",
  failed: "bg-red-50 text-red-700",
  refunded: "bg-red-50 text-red-700",
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  });
}

/** The invoice sheet, as buyers see it and as the editor previews it. */
export function InvoiceDocument({
  invoice,
  summary,
  payment,
}: {
  invoice: Invoice;
  summary: [string, string][];
  /** Shown under the total on screen. */
  payment?: ReactNode;
}) {
  const money = (cents: number) => formatMoney(cents, invoice.currency);
  const optionalMoney = (cents?: number) =>
    cents === undefined ? "—" : money(cents);

  return (
    <article className="aspect-[210/297] w-full rounded-2xl border border-[#e8e8ee] bg-white p-6 sm:p-10 print:rounded-none print:aspect-auto print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em]">Invoice</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <p className="text-sm text-[#85859d]">{invoice.number}</p>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusClass[invoice.status] || statusClass.pending}`}
            >
              {invoice.status === "pending" ? "Unpaid" : invoice.status}
            </span>
          </div>
        </div>
        <div className="text-right">
          {invoice.storeLogoImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={invoice.storeLogoImageUrl}
              alt=""
              className="mb-2 ml-auto h-10 w-auto object-contain"
            />
          )}
          <p className="font-semibold">{invoice.storeName}</p>
          {invoice.environment === "sandbox" && (
            <p className="mt-1 text-xs text-[#85859d]">Test mode</p>
          )}
        </div>
      </header>

      <section className="mt-4 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[#9999aa]">Billed to</h2>
          <p className="mt-1 text-sm font-medium">{invoice.customerName}</p>
          <p className="text-sm text-[#696978]">{invoice.customerEmail}</p>
        </div>
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[#9999aa]">Dates</h2>
          <p className="mt-1 text-sm">Issued {formatDate(invoice.issuedAt)}</p>
          {invoice.paidAt && (
            <p className="text-sm text-[#696978]">Paid {formatDate(invoice.paidAt)}</p>
          )}
        </div>
      </section>

      <table className="mt-8 w-full text-sm">
        <thead>
          <tr className="border-b border-[#e8e8ee] text-left text-xs uppercase tracking-wide text-[#9999aa]">
            <th className="py-2 font-semibold">Description</th>
            <th className="py-2 pl-3 text-right font-semibold">Qty</th>
            <th className="py-2 pl-3 text-right font-semibold">Unit price</th>
            <th className="py-2 pl-3 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, index) => (
            <tr key={index} className="border-b border-[#eeeef2] align-top">
              <td className="py-3 font-medium">{item.description}</td>
              <td className="py-3 pl-3 text-right">{item.quantity}</td>
              <td className="py-3 pl-3 text-right">{optionalMoney(item.unitAmount)}</td>
              <td className="py-3 pl-3 text-right">{optionalMoney(item.amount)}</td>
            </tr>
          ))}
          {summary.map(([label, value]) => (
            <tr key={label}>
              <td colSpan={2} />
              <td className="border-b border-[#eeeef2] py-3 pl-3 text-right text-[#696978]">{label}</td>
              <td className="border-b border-[#eeeef2] py-3 pl-3 text-right">{value}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={2} />
            <td className="py-4 pl-3 text-right text-base font-semibold">
              {invoice.status === "paid" ? "Total paid" : "Amount due"}
            </td>
            <td className="py-4 pl-3 text-right text-base font-semibold">{money(invoice.total)}</td>
          </tr>
        </tbody>
      </table>

      {invoice.status === "paid" && (
        <section className="mt-8 border-t border-[#e8e8ee] pt-5 text-sm">
          <h2 className="font-semibold">
            Payment: {invoice.gatewayName || invoice.gateway}
          </h2>
          <dl className="mt-2 space-y-1">
            <div className="flex gap-2">
              <dt className="text-[#696978]">Amount:</dt>
              <dd>{money(invoice.total)}</dd>
            </div>
            {invoice.paidAt && (
              <div className="flex gap-2">
                <dt className="text-[#696978]">Paid:</dt>
                <dd>{formatDate(invoice.paidAt)}</dd>
              </div>
            )}
            {invoice.paymentReference && (
              <div className="flex gap-2">
                <dt className="text-[#696978]">Reference:</dt>
                <dd className="min-w-0 break-all">{invoice.paymentReference}</dd>
              </div>
            )}
          </dl>
        </section>
      )}
      {payment}

      {invoice.paymentInstructions && (
        <section className="mt-8 hidden break-inside-avoid text-sm print:block">
          <h2 className="font-semibold">{invoice.paymentInstructions.title}</h2>
          <dl className="mt-1">
            {invoice.paymentInstructions.rows.map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="text-[#696978]">{label}:</dt>
                <dd className="break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </article>
  );
}
