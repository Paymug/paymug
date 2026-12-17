import { ProductForm } from "@/components/ProductForm";
import { getEmbedOrigin } from "@/lib/product-embed";
import { dashboardPageClass } from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { getActiveStoreForUser } from "@/lib/stores";
import { listProductCategories } from "@/lib/product-categories";

export default async function NewProductPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getActiveStoreForUser(user.id, user.activeStoreId, user.environment);
  if (!store) return null;
  const categories = await listProductCategories(user.id, store.id, user.environment);

  return (
    <div className={`${dashboardPageClass} !max-w-6xl`}>
      <h1 className="sr-only">New product</h1>
      <ProductForm
        storeCurrency={store.currency}
        categories={categories}
        embedOrigin={await getEmbedOrigin(store)}
      />
    </div>
  );
}
