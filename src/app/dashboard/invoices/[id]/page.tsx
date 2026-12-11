import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import {
  getInvoiceRates,
  listStoreInvoiceMethods,
} from "@/lib/invoice-payments";
import { findManualInvoice } from "@/lib/manual-invoices";
import { getStoreById } from "@/lib/stores";
import {
  listInvoiceCustomers,
  listInvoiceProducts,
} from "../invoice-options.utils";
import { InvoiceEditor } from "../InvoiceEditor";

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;
  const invoice = await findManualInvoice((await params).id, user.id);
  if (
    !invoice ||
    invoice.storeId !== store.id ||
    invoice.environment !== user.environment
  ) {
    notFound();
  }

  return (
    <InvoiceEditor
      // Reload the fields with what was saved.
      key={JSON.stringify(invoice)}
      invoice={invoice}
      currency={store.currency}
      products={await listInvoiceProducts(
        user.id,
        store.id,
        user.environment,
      )}
      customers={await listInvoiceCustomers(
        user.id,
        store.id,
        user.environment,
      )}
      paymentMethods={await listStoreInvoiceMethods({
        userId: user.id,
        storeId: store.id,
        environment: user.environment,
      })}
      {...(await getInvoiceRates({
        userId: user.id,
        storeId: store.id,
        environment: user.environment,
      }))}
      storeName={store.name}
      storeLogoImageUrl={store.logoImageUrl || undefined}
      issuedAt={invoice.createdAt}
      environment={user.environment}
    />
  );
}
