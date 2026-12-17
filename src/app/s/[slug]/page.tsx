import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppIcon } from "@/components/dashboard/Icon";
import { StoreSubscribeForm } from "@/components/StoreSubscribeForm";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { TransactionFeeNotice } from "@/components/TransactionFeeNotice";
import { StorefrontNavigation } from "@/components/StorefrontNavigation";
import { StorefrontNotifications } from "@/components/StorefrontNotifications";
import { StoreTestModeRibbon } from "@/components/StoreTestModeRibbon";
import { VisitorAnalyticsTracker } from "@/components/VisitorAnalyticsTracker";
import { StorefrontProductGrid } from "@/components/StorefrontProductGrid";
import { cardClass } from "@/components/ui.styles";
import { getSessionUser } from "@/lib/auth";
import { findUserByStoreSlug, listProductsByUser } from "@/lib/db";
import { getPrimaryStore, getStoreById } from "@/lib/stores";
import { getStorefrontBasePath } from "@/lib/storefront-paths";
import { listStorePages } from "@/lib/store-pages";
import { getRequestMode } from "@/lib/request-mode";
import { modePath } from "@/lib/store-mode.utils";
import { generateStorefrontMetadata } from "./page.utils";
import type { StorefrontPageProps } from "./page.types";
import clsx from "clsx";
import { hasProFeature } from "@/lib/app-license";
import { getCategoryProductOrder } from "@/lib/product-category-assignments";
import { sortProductsByOrder } from "@/lib/product-order.utils";
import { listProductCategories } from "@/lib/product-categories";

export const generateMetadata = generateStorefrontMetadata;

export default async function StorefrontPage({
  params,
  renderPrimaryStore = false,
}: StorefrontPageProps) {
  const { slug } = await params;
  const seller = await findUserByStoreSlug(slug, await getRequestMode());
  if (!seller) notFound();
  const viewer = await getSessionUser();
  const environment = await getRequestMode();
  const [
    store,
    primaryStore,
    allProducts,
    storePages,
    pagesUnlocked,
    affiliatesUnlocked,
    categories,
  ] = await Promise.all([
    getStoreById(seller.activeStoreId, seller.id, await getRequestMode()),
    getPrimaryStore(await getRequestMode()),
    listProductsByUser(seller.id, seller.activeStoreId, environment),
    listStorePages(seller.id, seller.activeStoreId, environment),
    hasProFeature("pages"),
    hasProFeature("affiliates"),
    listProductCategories(seller.id, seller.activeStoreId, environment),
  ]);
  const products = allProducts.filter(
    (product) =>
      product.status === "published" && !product.hideFromStorefront,
  );
  const publishedPages = pagesUnlocked ? storePages.filter(
    (page) => page.status === "published",
  ) : [];
  const topPages = publishedPages.filter((page) => page.navigation === "top");
  const footerPages = publishedPages.filter(
    (page) => page.navigation === "footer",
  );
  const isTestMode = environment === "sandbox";
  if (!store) notFound();
  const coverImageUrl =
    store.coverImageUrl ||
    (isTestMode ? undefined : seller.storeCoverImageUrl);
  if (!renderPrimaryStore && store.id === primaryStore?.id) redirect(modePath(environment, "/"));
  const storefrontBasePath = getStorefrontBasePath(store, primaryStore, environment);
  const categoryProductOrder = await getCategoryProductOrder(
    categories.map((category) => category.id),
  );
  const visibleCategories = categories.filter(
    (category) => category.visibleOnStorefront,
  );
  const categorizedProducts = visibleCategories
    .map((category) => ({
      category,
      products: sortProductsByOrder(
        products.filter((product) =>
          product.categoryIds.includes(category.id),
        ),
        categoryProductOrder.get(category.id),
      ),
    }))
    .filter((section) => section.products.length > 0);
  const uncategorizedProducts = products.filter(
    (product) =>
      !product.categoryIds.some((categoryId) =>
        categories.some((category) => category.id === categoryId),
      ),
  );

  return (
    <div className="flex min-h-screen flex-col">
      <VisitorAnalyticsTracker
        storeId={store.id}
        enabled={store.analyticsEnabled}
      />
      {isTestMode && <StoreTestModeRibbon />}
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-12">
        <div className="sticky top-4 z-10 mb-4 flex w-full items-center justify-center">
          <StorefrontNavigation
            pages={topPages}
            basePath={storefrontBasePath}
            affiliatesEnabled={
              affiliatesUnlocked && store.affiliatesEnabled
            }
            showDashboard={viewer?.id === seller.id}
            className="border border-border/60 rounded-full bg-white/80 justify-center w-fit px-4 backdrop-blur-xl"
          />
          {viewer?.id === seller.id && (
            <StorefrontNotifications
              userId={viewer.id}
              environment={environment}
              className="absolute right-0 top-1/2 -translate-y-1/2"
            />
          )}
        </div>

        <header
          className={clsx(
            "relative flex flex-col items-center text-center",
            coverImageUrl ? "" : "my-12"
          )}
        >
          {coverImageUrl && (
            <img
              src={coverImageUrl}
              alt={`${store.name} store cover`}
              className="aspect-4/1 w-full object-cover -mb-6 -mt-10 rounded-2xl"
            />
          )}

          {store.logoImageUrl ? (
            <img
              src={store.logoImageUrl}
              alt={`${store.name} logo`}
              className="h-16 w-16 rounded-xl object-cover ring-4 ring-white"
            />
          ) : (
            <div className="rounded-xl ring-4 ring-white">
              <AppIcon size={48} />
            </div>
          )}
          <h1 className="mt-4 text-3xl font-bold tracking-tight">
            {store.name}
          </h1>
          <p className="mt-2 max-w-xl whitespace-pre-line text-muted">
            {store.description || `Digital products from ${seller.name}`}
          </p>
        </header>

        {products.length === 0 ? (
          <div
            className={`${cardClass} mt-10 px-6 py-16 text-center text-sm text-muted`}
          >
            No products published yet.
          </div>
        ) : (
          <div className="my-14 space-y-14">
            {!!uncategorizedProducts.length && (
              <StorefrontProductGrid
                products={uncategorizedProducts}
                isTestMode={isTestMode}
                displayPurchases={store.displayPurchasesEnabled}
              />
            )}
            {categorizedProducts.map(({ category, products: categoryProducts }) => (
              <section key={category.id}>
                <Link
                  href={`${storefrontBasePath}/${category.slug}`}
                  className="group inline-block"
                >
                  <h2 className="text-2xl font-semibold tracking-tight group-hover:text-accent-dark">
                    {category.name}
                  </h2>
                </Link>
                {category.description && (
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
                    {category.description}
                  </p>
                )}
                <StorefrontProductGrid
                  products={categoryProducts}
                  isTestMode={isTestMode}
                  displayPurchases={store.displayPurchasesEnabled}
                  className="mt-6"
                />
              </section>
            ))}
          </div>
        )}
      </main>

      <StoreSubscribeForm storeSlug={seller.storeSlug} mode={environment} />
      <StorefrontFooter
        pages={footerPages}
        basePath={storefrontBasePath}
      />
      <TransactionFeeNotice store={store} products={products} />
    </div>
  );
}
