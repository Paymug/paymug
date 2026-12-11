import { getSessionUser } from "@/lib/auth";
import {
  getInvoiceRates,
  listStoreInvoiceMethods,
} from "@/lib/invoice-payments";
import { getStoreById } from "@/lib/stores";
import {
  listInvoiceCustomers,
  listInvoiceProducts,
} from "../invoice-options.utils";
import { InvoiceEditor } from "../InvoiceEditor";

export default async function NewInvoicePage() {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;

  return (
    <InvoiceEditor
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
      issuedAt={new Date().toISOString()}
      environment={user.environment}
    />
  );
}
