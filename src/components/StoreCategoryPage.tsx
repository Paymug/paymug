import Link from "next/link";
import { AppIcon } from "./dashboard/Icon";
import { StoreSubscribeForm } from "./StoreSubscribeForm";
import { StorefrontFooter } from "./StorefrontFooter";
import { TransactionFeeNotice } from "./TransactionFeeNotice";
import { StorefrontNavigation } from "./StorefrontNavigation";
import { StorefrontNotifications } from "./StorefrontNotifications";
import { StorefrontProductGrid } from "./StorefrontProductGrid";
import { StoreTestModeRibbon } from "./StoreTestModeRibbon";
import { VisitorAnalyticsTracker } from "./VisitorAnalyticsTracker";
import { hasProFeature } from "@/lib/app-license";
import { getSessionUser } from "@/lib/auth";
import { findUserById, listProductsByUser } from "@/lib/db";
import { getCategoryProductOrder } from "@/lib/product-category-assignments";
import { sortProductsByOrder } from "@/lib/product-order.utils";
import { listStorePages } from "@/lib/store-pages";
import { getRequestMode } from "@/lib/request-mode";
import { getPrimaryStore } from "@/lib/stores";
import { getStorefrontBasePath } from "@/lib/storefront-paths";
import type { StoreCategoryPageProps } from "./StoreCategoryPage.types";

export async function StoreCategoryPage({
  store,
  category,
}: StoreCategoryPageProps) {
  const [seller, viewer, primaryStore, pagesUnlocked, affiliatesUnlocked] =
    await Promise.all([
      findUserById(store.userId),
      getSessionUser(),
      getPrimaryStore(await getRequestMode()),
      hasProFeature("pages"),
      hasProFeature("affiliates"),
    ]);
  if (!seller) return null;
  const environment = await getRequestMode();
  const [allProducts, storePages, categoryProductOrder] = await Promise.all([
    listProductsByUser(store.userId, store.id, environment),
    listStorePages(store.userId, store.id, environment),
    getCategoryProductOrder([category.id]),
  ]);
  const products = sortProductsByOrder(
    allProducts.filter(
      (product) =>
        product.status === "published" &&
        !product.hideFromStorefront &&
        product.categoryIds.includes(category.id),
    ),
    categoryProductOrder.get(category.id),
  );
  const publishedPages = pagesUnlocked
    ? storePages.filter((page) => page.status === "published")
    : [];
  const topPages = publishedPages.filter((page) => page.navigation === "top");
  const footerPages = publishedPages.filter(
    (page) => page.navigation === "footer",
  );
  const basePath = getStorefrontBasePath(store, primaryStore, environment);
  const isTestMode = environment === "sandbox";

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <VisitorAnalyticsTracker
        storeId={store.id}
        enabled={store.analyticsEnabled}
      />
      {isTestMode && <StoreTestModeRibbon />}
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-12">
        <div className="sticky top-4 z-10 mb-4 flex w-full items-center justify-center">
          <StorefrontNavigation
            pages={topPages}
            basePath={basePath}
            affiliatesEnabled={affiliatesUnlocked && store.affiliatesEnabled}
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
        <header className="my-12 text-center">
          <Link href={basePath || "/"} className="inline-flex items-center gap-2">
            {store.logoImageUrl ? (
              <img
                src={store.logoImageUrl}
                alt={`${store.name} logo`}
                className="h-8 w-8 rounded-lg object-cover"
              />
            ) : (
              <AppIcon size={30} />
            )}
            <span className="text-sm font-semibold text-muted">{store.name}</span>
          </Link>
          <h1 className="mt-5 text-4xl font-bold tracking-tight">
            {category.name}
          </h1>
          {category.description && (
            <p className="mx-auto mt-3 max-w-2xl whitespace-pre-line text-muted">
              {category.description}
            </p>
          )}
        </header>

        {products.length ? (
          <StorefrontProductGrid
            products={products}
            isTestMode={isTestMode}
            displayPurchases={store.displayPurchasesEnabled}
          />
        ) : (
          <p className="py-16 text-center text-sm text-muted">
            No products published in this category yet.
          </p>
        )}
      </main>
      <StoreSubscribeForm storeSlug={store.slug} mode={environment} />
      <StorefrontFooter pages={footerPages} basePath={basePath} />
      <TransactionFeeNotice store={store} products={products} />
    </div>
  );
}
