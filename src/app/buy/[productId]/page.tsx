import Link from "next/link";
import { ProductDescription } from "@/components/ProductDescription";
import { PayWhatYouWantBadge } from "@/components/PayWhatYouWantBadge";
import { StoreTestModeRibbon } from "@/components/StoreTestModeRibbon";
import { VisitorAnalyticsTracker } from "@/components/VisitorAnalyticsTracker";
import { cardClass } from "@/components/ui.styles";
import { CheckoutClient } from "./CheckoutClient";
import { formatProductPageMoney } from "./product-page.utils";
import { generateProductMetadata } from "./page-metadata.utils";
import { loadCheckoutPage } from "./checkout-page.utils";
import type { BuyPageProps } from "./page.types";
import Powered from "@/components/PoweredBy";
import { modePath } from "@/lib/store-mode.utils";
import { ProductConfigurationPicker } from "@/components/ProductConfigurationPicker";
import PaymentSheet from "./PaymentSheet";

export const generateMetadata = generateProductMetadata;

export default async function BuyPage({ params, searchParams }: BuyPageProps) {
  const { productId } = await params;
  const resolvedSearchParams = await searchParams;
  const { cancelled } = resolvedSearchParams;
  const {
    product,
    store,
    isPreview,
    checkoutPrice,
    configuration,
    seatAddOn,
    startPrice,
    isSandbox,
    priceSuffix,
    billingSummary,
    perpetualUpdateSummary,
    checkoutProps,
  } = await loadCheckoutPage(productId, resolvedSearchParams, {
    allowPreview: true,
  });

  return (
    <div className="h-dvh overflow-y-auto bg-white lg:h-auto lg:min-h-screen lg:overflow-visible">
      <VisitorAnalyticsTracker
        storeId={store.id}
        enabled={store.analyticsEnabled && !isPreview}
      />
      {isPreview && (
        <div className="bg-amber-100 px-6 py-2 text-center text-sm text-amber-900">
          Preview — this is a draft product
        </div>
      )}
      {isSandbox && <StoreTestModeRibbon />}

      <nav
        aria-label="Store"
        className="sticky top-0 z-20 flex items-center bg-white/80 px-4 py-3 backdrop-blur-md lg:hidden"
      >
        <Link
          className="flex min-w-0 items-center gap-2 text-sm font-medium"
          href={modePath(product.environment, `/s/${store.slug}`)}
          aria-label={`${store.name} store`}
        >
          {store.logoImageUrl ? (
            <img
              src={store.logoImageUrl}
              alt={`${store.name} logo`}
              className="h-6 w-6 rounded-lg object-cover"
            />
          ) : null}
          <span className="truncate">{store.name}</span>
        </Link>
      </nav>

      <main className="bg-white">
        <div className="mx-auto flex flex-col lg:flex-row max-w-5xl px-4 pb-28 pt-5 gap-8 lg:gap-14 lg:pb-10">
          <div
            id="details"
            className="flex flex-col gap-6 flex-1 min-h-0 min-w-0 lg:sticky lg:top-6"
          >
            <div className="flex-1">
              <header className="mx-auto hidden w-full max-w-5xl items-center justify-between pb-4 mb-4 border-b border-border lg:flex">
                <div className="flex h-8 items-center">
                  <Link
                    className="flex flex-row items-end gap-2"
                    href={modePath(product.environment, `/s/${store.slug}`)}
                    aria-label={`${store.name} store`}
                  >
                    {store.logoImageUrl && (
                      <img
                        src={store.logoImageUrl}
                        alt={`${store.name} logo`}
                        className="h-6 w-6 rounded-lg object-cover"
                      />
                    )}
                    {store.name}
                  </Link>
                </div>
              </header>

              <div className="mb-6 flex items-start justify-between gap-4 sm:gap-6">
                <div className="min-w-0">
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    {product.name}
                  </h1>
                  {store.displayPurchasesEnabled &&
                  product.purchaseCount > 0 ? (
                    <p className="mt-2 text-sm text-muted">
                      {product.purchaseCount.toLocaleString()} purchased
                    </p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <p className="text-xl font-bold sm:text-3xl">
                      {formatProductPageMoney(checkoutPrice, product.currency)}
                      {priceSuffix}
                    </p>
                    {product.customAmountEnabled && <PayWhatYouWantBadge />}
                  </div>
                  {perpetualUpdateSummary ? (
                    <p className="mt-1 hidden max-w-56 sm:block text-xs leading-5 text-muted">
                      {perpetualUpdateSummary}
                    </p>
                  ) : billingSummary ? (
                    <p className="mt-1 hidden text-xs sm:block leading-5 text-muted">
                      {billingSummary}
                    </p>
                  ) : null}
                </div>
              </div>
              {perpetualUpdateSummary || billingSummary ? (
                <p className="-mt-4 mb-6 text-xs leading-5 text-muted sm:hidden">
                  {perpetualUpdateSummary || billingSummary}
                </p>
              ) : null}

              {!seatAddOn && (
              <ProductConfigurationPicker
                options={product.options}
                bundles={product.bundles}
                selectedOptionId={configuration.selectedOption?.id}
                selectedBundleChoiceIds={Object.fromEntries(
                  product.bundles.map((bundle) => [
                    bundle.id,
                    configuration.selectedBundleChoices
                      .filter((selection) => selection.bundle.id === bundle.id)
                      .map((selection) => selection.choice.id),
                  ]),
                )}
                currency={product.currency}
              />
              )}

              {product.imageUrl && (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="aspect-video w-full object-cover rounded-xl mb-6"
                />
              )}
              {product.description && (
                <ProductDescription
                  value={product.description}
                  className="mt-6"
                />
              )}
            </div>

            <div className="hidden lg:block">
              <Powered />
            </div>
          </div>

          <PaymentSheet
            title={product.name}
            buttonLabel={`Buy now · ${formatProductPageMoney(startPrice, product.currency)}${priceSuffix}`}
            defaultOpen={Boolean(cancelled)}
          >
            <div id="payment" className="w-full lg:w-86 lg:shrink-0">
              <div
                className={`${cardClass} max-lg:rounded-none max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none lg:sticky lg:top-6 overflow-hidden`}
              >
                {/* <h2 className="font-semibold px-6 py-3 border-b border-border">
              Checkout
            </h2> */}

                {cancelled && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Payment was cancelled. You can try again below.
                  </p>
                )}

                <CheckoutClient {...checkoutProps} />
              </div>
            </div>
          </PaymentSheet>

          <div className="lg:hidden">
            <Powered />
          </div>
        </div>
      </main>
    </div>
  );
}
