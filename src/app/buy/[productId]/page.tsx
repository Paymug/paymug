import Link from "next/link";
import { effectiveProduct, variantCustomKey } from "@/lib/product-variants";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ProductDescription } from "@/components/ProductDescription";
import { PayWhatYouWantBadge } from "@/components/PayWhatYouWantBadge";
import { StoreTestModeRibbon } from "@/components/StoreTestModeRibbon";
import { VisitorAnalyticsTracker } from "@/components/VisitorAnalyticsTracker";
import { cardClass } from "@/components/ui.styles";
import { getSessionUser } from "@/lib/auth";
import { findProductByPublicIdentifier, findUserById } from "@/lib/db";
import {
  getPayPalCredentials,
  getStripeCredentials,
} from "@/lib/payment-credentials";
import {
  formatProductBillingSummary,
  formatProductPriceSuffix,
  isSubscriptionProduct,
} from "@/lib/product-billing";
import {
  formatLicenseUpdatePeriodLabel,
  isPerpetualLicenseProduct,
} from "@/lib/license-entitlements";
import { getProviderFees } from "@/lib/payment-fees";
import { calculateCheckoutPricing } from "@/lib/product-pricing";
import { getStoreById } from "@/lib/stores";
import { listCheckoutPlugins } from "@/lib/payment-plugins/checkout";
import { listCheckoutMethods } from "@/lib/payment-methods";
import { CheckoutClient } from "./CheckoutClient";
import {
  buildProductSlugRedirectPath,
  formatProductPageMoney,
} from "./product-page.utils";
import { generateProductMetadata } from "./page-metadata.utils";
import type { BuyPageProps } from "./page.types";
import Powered from "@/components/PoweredBy";
import { getCustomerSession } from "@/lib/customer-auth";
import { scheduleCheckoutReminder } from "@/lib/checkout-reminders";
import { getRequestOrigin } from "@/lib/request-origin.utils";
import {
  parseCustomCheckoutAmount,
  resolveProductCheckoutPrice,
} from "@/lib/custom-product-amount";
import {
  parseCheckoutCustomData,
  parseInitialCheckoutEmail,
} from "@/lib/checkout-custom-data";
import { getProductPublicPath } from "@/lib/product-paths";
import { getRequestMode } from "@/lib/request-mode";
import { modePath } from "@/lib/store-mode.utils";
import { canSellExtraSeats } from "@/lib/extra-seats";
import { ProductConfigurationPicker } from "@/components/ProductConfigurationPicker";
import {
  resolveCheckoutConfiguration,
  SeatAddOnError,
} from "@/lib/seat-addons";
import { extraSeatsCustomKey } from "@/lib/extra-seats";
import PaymentSheet from "./PaymentSheet";

export const generateMetadata = generateProductMetadata;

export default async function BuyPage({ params, searchParams }: BuyPageProps) {
  const { productId } = await params;
  const resolvedSearchParams = await searchParams;
  const { amount, cancelled, discount, preview, ref } = resolvedSearchParams;
  const custom = parseCheckoutCustomData(resolvedSearchParams);
  const initialEmail = parseInitialCheckoutEmail(resolvedSearchParams.email);
  const requestedVariant = resolvedSearchParams.variant;
  if (typeof requestedVariant === "string" && !custom[variantCustomKey]) {
    custom[variantCustomKey] = requestedVariant;
  }

  const baseProduct = await findProductByPublicIdentifier(
    productId,
    await getRequestMode(),
  );
  if (!baseProduct) notFound();
  const product = effectiveProduct(baseProduct, custom);
  const wrongModeAddress = product.environment !== (await getRequestMode());
  if (
    wrongModeAddress ||
    (product.slug && productId === product.id && product.slug !== product.id)
  ) {
    redirect(buildProductSlugRedirectPath(product, resolvedSearchParams));
  }
  const isPreview = product.status !== "published";
  if (isPreview) {
    if (preview === undefined) notFound();
    const user = await getSessionUser();
    if (user?.id !== product.userId) notFound();
  }

  const [seller, store] = await Promise.all([
    findUserById(product.userId),
    getStoreById(product.storeId, product.userId, product.environment),
  ]);
  if (!seller || !store) notFound();

  let customAmount: number | undefined;
  let checkoutPrice = product.price;
  try {
    customAmount = parseCustomCheckoutAmount(amount);
    checkoutPrice = resolveProductCheckoutPrice(product, customAmount);
  } catch {
    notFound();
  }
  let resolved: Awaited<ReturnType<typeof resolveCheckoutConfiguration>>;
  try {
    resolved = await resolveCheckoutConfiguration(product, custom, checkoutPrice);
  } catch (error) {
    if (error instanceof SeatAddOnError) notFound();
    throw error;
  }
  const { configuration, seatAddOn } = resolved;
  if (seatAddOn && configuration.extraSeats < 1) {
    const params = new URLSearchParams(
      Object.entries(resolvedSearchParams).flatMap(([key, value]) =>
        typeof value === "string" ? [[key, value]] : [],
      ),
    );
    params.set(`[custom][${extraSeatsCustomKey}]`, "1");
    redirect(`${getProductPublicPath(product)}?${params.toString()}`);
  }
  checkoutPrice = configuration.price;

  const customer = await getCustomerSession();
  if (customer && product.status === "published") {
    await scheduleCheckoutReminder({
      userId: product.userId,
      storeId: product.storeId,
      productId: product.id,
      productSlug: product.slug,
      environment: product.environment,
      customerEmail: customer.email,
      customerName: customer.name,
      productName: product.name,
      customAmount: amount,
      custom: configuration.custom,
      requestUrl: getRequestOrigin(await headers()) || "http://localhost",
    }).catch((error) => {
      console.error("Could not schedule checkout reminder", error);
    });
  }

  const methods = await listCheckoutMethods(product, store, await headers());
  const paypal = methods.includes("paypal")
    ? await getPayPalCredentials(
        product.userId,
        product.environment,
        product.storeId,
      )
    : undefined;
  const stripe = methods.includes("stripe")
    ? await getStripeCredentials(
        product.userId,
        product.environment,
        product.storeId,
      )
    : undefined;
  const providerFees = await getProviderFees(
    product.storeId,
    methods,
    product.environment,
  );
  const totalWith = (method: string) =>
    calculateCheckoutPricing(product, 0, checkoutPrice, providerFees[method])
      .total;
  const pluginProviders = await listCheckoutPlugins(methods, product, totalWith);
  const offered = [
    ...(paypal ? ["paypal"] : []),
    ...(stripe ? ["stripe"] : []),
    ...pluginProviders.map((provider) => provider.id),
  ];
  // The button names the total of the method picked at the start.
  const first = methods.find((method) => offered.includes(method));
  const startPrice = first
    ? totalWith(first)
    : calculateCheckoutPricing(product, 0, checkoutPrice).total;
  const isSandbox = product.environment === "sandbox";
  const perpetualLicense = isPerpetualLicenseProduct(product);
  const priceSuffix = perpetualLicense ? "" : formatProductPriceSuffix(product);
  const billingSummary = formatProductBillingSummary(product);
  const perpetualUpdateSummary = perpetualLicense
    ? `Includes ${formatLicenseUpdatePeriodLabel(
        product.licenseUpdatePeriodUnit || "year",
        product.licenseUpdatePeriodCount,
      )} of product updates`
    : undefined;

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

                <CheckoutClient
                  storeId={store.id}
                  productId={product.id}
                  productName={product.name}
                  productPrice={checkoutPrice}
                  defaultProductPrice={product.price}
                  customAmountEnabled={product.customAmountEnabled}
                  allowNote={product.allowNote}
                  notePlaceholder={product.notePlaceholder}
                  abandonmentEnabled={store.abandonmentPopupEnabled}
                  abandonmentQuestion={store.abandonmentQuestion}
                  abandonmentOptions={store.abandonmentOptions}
                  customAmount={customAmount}
                  custom={configuration.custom}
                  extraSeatsEnabled={canSellExtraSeats(product)}
                  extraSeats={configuration.extraSeats}
                  extraSeatLabel={product.extraSeatLabel}
                  extraSeatsPrice={configuration.extraSeatsPrice}
                  seatAddOn={Boolean(seatAddOn)}
                  lockedEmail={seatAddOn?.customerEmail}
                  initialEmail={initialEmail}
                  affiliateRef={ref?.trim() || undefined}
                  initialDiscountCode={discount?.trim() || undefined}
                  storeFee={{
                    transactionFeeType: product.transactionFeeType,
                    transactionFeeValue: product.transactionFeeValue,
                  }}
                  providerFees={providerFees}
                  methodOrder={methods}
                  paypalClientId={paypal?.clientId}
                  stripeEnabled={Boolean(stripe)}
                  pluginProviders={pluginProviders}
                  mode={paypal?.mode || stripe?.mode || product.environment}
                  currency={product.currency}
                  isSubscription={isSubscriptionProduct(product)}
                  trialDays={product.trialDays}
                  billingSummary={billingSummary}
                  priceSuffix={priceSuffix}
                />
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
