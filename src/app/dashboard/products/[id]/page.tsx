import { HugeiconsIcon } from "@hugeicons/react";
import {
  SquareArrowUpRightIcon,
} from "@hugeicons/core-free-icons";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ProductForm } from "@/components/ProductForm";
import { getEmbedOrigin } from "@/lib/product-embed";
import { dashboardPageClass } from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { findProductById } from "@/lib/db";
import { getActiveStoreForUser } from "@/lib/stores";
import { listProductCategories } from "@/lib/product-categories";

type Props = { params: Promise<{ id: string }> };

export default async function EditProductPage({ params }: Props) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return null;

  const product = await findProductById(id);
  if (!product || product.userId !== user.id) notFound();
  const store = await getActiveStoreForUser(user.id, user.activeStoreId, user.environment);
  if (!store) notFound();
  const categories = await listProductCategories(user.id, store.id, user.environment);

  return (
    <div className={`${dashboardPageClass} !max-w-6xl`}>
      <ProductForm
        product={product}
        storeCurrency={store.currency}
        categories={categories}
        embedOrigin={await getEmbedOrigin(store)}
      />
    </div>
  );
}
