import { getSessionUser } from "@/lib/auth";
import { StoreStatusSettings } from "@/components/dashboard/StoreStatusSettings";
import { getStoreById } from "@/lib/stores";

export default async function StoreStatusPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;

  return (
    <>
      <h1 className="sr-only">Store status</h1>
      <StoreStatusSettings storeId={store.id} storeName={store.name} />
    </>
  );
}
