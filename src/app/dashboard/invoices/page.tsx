import {
  dashboardPageClass,
  dashboardPageCopyClass,
} from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { listManualInvoices } from "@/lib/manual-invoices";
import { getStoreById } from "@/lib/stores";
import { InvoicesWorkspace } from "./InvoicesWorkspace";

export default async function InvoicesPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;
  const invoices = await listManualInvoices(
    user.id,
    store.id,
    user.environment,
  );

  return (
    <div className={dashboardPageClass}>
      <h1 className="sr-only">Invoices</h1>
      <p className={dashboardPageCopyClass}>
        Invoices you created yourself. Order invoices stay under Orders.
      </p>
      <InvoicesWorkspace invoices={invoices} />
    </div>
  );
}
