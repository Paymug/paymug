import { dashboardPageClass, dashboardPageCopyClass } from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { listProductSummariesByUser } from "@/lib/db";
import { getStoreById } from "@/lib/stores";
import { AbandonedCheckoutAutomation } from "./AbandonedCheckoutAutomation";

export default async function AutomationsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;
  const products = await listProductSummariesByUser(
    user.id,
    store.id,
    user.environment,
  );
  return (
    <div className={dashboardPageClass}>
      <h1 className="sr-only">Automations</h1>
      <p className={dashboardPageCopyClass}>
        Recover sales with automatic customer follow-ups.
      </p>
      <AbandonedCheckoutAutomation
        initialEnabled={store.abandonedCheckoutRemindersEnabled}
        initialSubject={store.abandonedCheckoutEmailSubject}
        initialBody={store.abandonedCheckoutEmailBody}
        storeName={store.name}
        products={products
          .filter((product) => product.status === "published")
          .map(({ id, name, slug }) => ({
            id,
            name,
            slug,
            environment: user.environment,
          }))}
      />
    </div>
  );
}
