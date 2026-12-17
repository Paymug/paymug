import "server-only";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getCheckoutDisplays } from "@/lib/checkout-display";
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
import {
  buildProductSlugRedirectPath,
  needsSlugRedirect,
} from "./product-page.utils";
import type { CheckoutClientProps } from "./CheckoutClient.types";
import type { BuyPageSearchParams, CheckoutPageOptions } from "./page.types";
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
import { effectiveProduct, variantCustomKey } from "@/lib/product-variants";
import { canSellExtraSeats, extraSeatsCustomKey } from "@/lib/extra-seats";
import {
  resolveCheckoutConfiguration,
  SeatAddOnError,
} from "@/lib/seat-addons";

/** Everything the checkout form needs, for the product page and the embed. */
export async function loadCheckoutPage(
  productId: string,
  resolvedSearchParams: BuyPageSearchParams,
  {
    pathFor = getProductPublicPath,
    allowPreview = false,
    followSlug = true,
  }: CheckoutPageOptions,
) {
  const { amount, discount, preview, ref } = resolvedSearchParams;
  const custom = parseCheckoutCustomData(resolvedSearchParams);
  const initialEmail = parseInitialCheckoutEmail(resolvedSearchParams.email);
  const initialMethod =
    typeof resolvedSearchParams.method === "string"
      ? resolvedSearchParams.method.slice(0, 60)
      : undefined;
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
  if (wrongModeAddress || needsSlugRedirect(product, productId, followSlug)) {
    redirect(
      buildProductSlugRedirectPath(product, resolvedSearchParams, pathFor),
    );
  }
  const isPreview = product.status !== "published";
  if (isPreview) {
    if (!allowPreview || preview === undefined) notFound();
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
    redirect(`${pathFor(product)}?${params.toString()}`);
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
  const [pluginProviders, displays] = await Promise.all([
    listCheckoutPlugins(methods, product, totalWith),
    getCheckoutDisplays(product.storeId, methods, product.environment),
  ]);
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

  const checkoutProps: CheckoutClientProps = {
    storeId: store.id,
    productId: product.id,
    productName: product.name,
    productPrice: checkoutPrice,
    defaultProductPrice: product.price,
    customAmountEnabled: product.customAmountEnabled,
    allowNote: product.allowNote,
    notePlaceholder: product.notePlaceholder,
    abandonmentEnabled: store.abandonmentPopupEnabled,
    abandonmentQuestion: store.abandonmentQuestion,
    abandonmentOptions: store.abandonmentOptions,
    customAmount,
    custom: configuration.custom,
    extraSeatsEnabled: canSellExtraSeats(product),
    extraSeats: configuration.extraSeats,
    extraSeatLabel: product.extraSeatLabel,
    extraSeatsPrice: configuration.extraSeatsPrice,
    seatAddOn: Boolean(seatAddOn),
    lockedEmail: seatAddOn?.customerEmail,
    initialEmail,
    initialMethod,
    affiliateRef: ref?.trim() || undefined,
    initialDiscountCode: discount?.trim() || undefined,
    storeFee: {
      transactionFeeType: product.transactionFeeType,
      transactionFeeValue: product.transactionFeeValue,
    },
    providerFees,
    displays,
    methodOrder: methods,
    paypalClientId: paypal?.clientId,
    stripeEnabled: Boolean(stripe),
    pluginProviders,
    mode: paypal?.mode || stripe?.mode || product.environment,
    currency: product.currency,
    isSubscription: isSubscriptionProduct(product),
    trialDays: product.trialDays,
    billingSummary,
    priceSuffix,
  };

  return {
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
  };
}
