import { EmbedSettings } from "@/components/dashboard/EmbedSettings";
import { dashboardPageClass } from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { listProductSummariesByUser } from "@/lib/db";
import { getEmbedOrigin } from "@/lib/product-embed";
import { getActiveStoreForUser } from "@/lib/stores";

export default async function EmbedSettingsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getActiveStoreForUser(
    user.id,
    user.activeStoreId,
    user.environment,
  );
  if (!store) return null;
  const products = await listProductSummariesByUser(
    user.id,
    store.id,
    user.environment,
  );

  return (
    <div className={`${dashboardPageClass} !max-w-none pt-6`}>
      <h1 className="sr-only">Embed</h1>
      <EmbedSettings
        products={products}
        environment={user.environment}
        origin={await getEmbedOrigin(store)}
      />
    </div>
  );
}
