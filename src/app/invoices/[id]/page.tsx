import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getCustomerSession } from "@/lib/customer-auth";
import { formatMoney } from "@/lib/format";
import {
  getInvoiceAccess,
  getInvoiceSummary,
  isInvoicePayable,
} from "@/lib/invoices";
import { InvoiceDocument } from "../InvoiceDocument";
import { ManualInvoiceSheet } from "../ManualInvoiceSheet";
import { PrintButton } from "../PrintButton";
import { CopyPayLinkButton } from "../CopyPayLinkButton";
import { getRequestMode } from "@/lib/request-mode";
import { modePath } from "@/lib/store-mode.utils";
import { findOrderById } from "@/lib/db";
import { findManualInvoice } from "@/lib/manual-invoices";

export const metadata: Metadata = {
  title: "Invoice",
  robots: { index: false, follow: false },
};

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Buyers sign in per mode, so open the invoice at the address of its mode.
  const order = (await findOrderById(id)) ?? (await findManualInvoice(id));
  const mode = await getRequestMode();
  if (order && order.environment !== mode) {
    redirect(
      modePath(order.environment, `/invoices/${encodeURIComponent(id)}`),
    );
  }
  const access = await getInvoiceAccess(id);
  if (!access) {
    const [user, customer] = await Promise.all([
      getSessionUser(),
      getCustomerSession(),
    ]);
    if (!user && !customer) {
      const next = encodeURIComponent(
        modePath(mode, `/invoices/${encodeURIComponent(id)}`),
      );
      redirect(modePath(mode, `/customer/login?next=${next}`));
    }
    notFound();
  }
  const { invoice, role, payable, paymentMethods } = access;
  const money = (cents: number) => formatMoney(cents, invoice.currency);
  const backHref = role === "merchant"
    ? invoice.manual ? "/dashboard/invoices" : "/dashboard/orders"
    : modePath(invoice.environment, "/customer#invoices");

  return (
    <main className="min-h-dvh bg-[#f7f7f8] px-4 py-8 text-[#27272f] print:bg-white print:p-0">
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <a href={backHref} className="text-sm font-medium text-[#696978] hover:underline">
            ← Back to {role !== "merchant" ? "portal" : invoice.manual ? "invoices" : "orders"}
          </a>
          <div className="flex flex-wrap items-center gap-2">
            {payable && !invoice.manual && (
              <a
                href={modePath(invoice.environment, `/api/invoices/${encodeURIComponent(invoice.id)}/pay`)}
                className="rounded-lg bg-[#ffd84d] px-4 py-2 text-sm font-semibold text-[#2a2a33] transition hover:bg-[#ffcf1f]"
              >
                Pay {money(invoice.total)}
              </a>
            )}
            {role === "merchant" && isInvoicePayable(invoice.status) && (
              <CopyPayLinkButton />
            )}
            <a
              href={modePath(invoice.environment, `/api/invoices/${encodeURIComponent(invoice.id)}/download`)}
              className="rounded-lg border border-[#e0e0e8] bg-white px-4 py-2 text-sm font-semibold text-[#34343e] transition hover:bg-[#f7f7f8]"
            >
              Download
            </a>
            <PrintButton />
          </div>
        </div>

        {paymentMethods && paymentMethods.length > 0 ? (
          <ManualInvoiceSheet
            invoice={invoice}
            methods={paymentMethods}
            checkoutUrl={modePath(invoice.environment, `/api/invoices/${encodeURIComponent(invoice.id)}/checkout`)}
          />
        ) : (
          <InvoiceDocument invoice={invoice} summary={getInvoiceSummary(invoice)} />
        )}
      </div>
    </main>
  );
}
