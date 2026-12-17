import { CheckoutClient } from "@/app/buy/[productId]/CheckoutClient";
import { loadCheckoutPage } from "@/app/buy/[productId]/checkout-page.utils";
import type { BuyPageProps } from "@/app/buy/[productId]/page.types";
import { ProductConfigurationPicker } from "@/components/ProductConfigurationPicker";
import type { CheckoutClientProps } from "@/app/buy/[productId]/CheckoutClient.types";
import type { CheckoutDisplays } from "@/lib/checkout-display.types";
import { VisitorAnalyticsTracker } from "@/components/VisitorAnalyticsTracker";
import { cardClass } from "@/components/ui.styles";
import { modePath } from "@/lib/store-mode.utils";

/** Card providers behind a button that opens their form in a pop-up. */
function popupDisplays({
  pluginProviders = [],
  displays,
}: CheckoutClientProps): CheckoutDisplays {
  const popups = pluginProviders.filter((provider) => provider.cardForm);
  return {
    ...displays,
    ...Object.fromEntries(popups.map((provider) => [provider.id, "popup"])),
  };
}

/** The checkout form alone, for a seller's own page. Published products only. */
export default async function EmbedCheckoutPage({
  params,
  searchParams,
}: BuyPageProps) {
  const query = await searchParams;
  const { product, store, configuration, seatAddOn, isSandbox, checkoutProps } =
    await loadCheckoutPage((await params).productId, query, {
      // Pasted code names the product by id, which never changes.
      followSlug: false,
      pathFor: (item) =>
        modePath(item.environment, `/embed/${encodeURIComponent(item.id)}`),
    });
  const hasPicker =
    !seatAddOn && Boolean(product.options.length || product.bundles.length);

  return (
    <div className={`${cardClass} overflow-hidden`}>
      <VisitorAnalyticsTracker
        storeId={checkoutProps.storeId}
        enabled={store.analyticsEnabled && query.preview !== "true"}
        embedFrom={typeof query.from === "string" ? query.from : undefined}
      />
      {isSandbox && (
        <p className="bg-amber-100 px-6 py-1.5 text-center text-xs text-amber-900">
          Test mode: no real money is charged
        </p>
      )}
      {hasPicker && (
        <div className="px-6 pt-6 [&>div]:mb-0">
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
        </div>
      )}
      {/* Its leave-page prompt would interrupt the seller's site. */}
      <CheckoutClient
        {...checkoutProps}
        abandonmentEnabled={false}
        displays={
          query.popup === "true"
            ? popupDisplays(checkoutProps)
            : checkoutProps.displays
        }
      />
    </div>
  );
}
