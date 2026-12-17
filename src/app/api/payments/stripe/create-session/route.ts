import { isCheckoutMethodAllowed } from "@/lib/payment-methods";
import { cookies } from "next/headers";
import { noteResubscribeStarted, resolveResubscribe } from "@/lib/lemonsqueezy/resubscribe.server";
import { effectiveProduct } from "@/lib/product-variants";
import { z } from "zod";
import {
  findAffiliateByCode,
  resolveDiscount,
  subscribeCheckoutCustomer,
} from "@/lib/commerce-features";
import {
  createOrder,
  findProductById,
  updateOrder,
} from "@/lib/db";
import { getStripeCredentials } from "@/lib/payment-credentials";
import { notifyInvoiceCreated } from "@/lib/notification-events";
import { formatPaymentFailureDetails } from "@/lib/payment-failure.utils";
import {
  getProductBillingCadence,
  isSubscriptionProduct,
  toStripeIntervalUnit,
} from "@/lib/product-billing";
import { getProviderFee } from "@/lib/payment-fees";
import { calculateCheckoutPricing } from "@/lib/product-pricing";
import { getProductPublicPath } from "@/lib/product-paths";
import { getRuntimeAbsoluteUrl } from "@/lib/runtime-env";
import { createStripeCheckoutSession } from "@paymug/plugin-stripe/api";
import { jsonError, uid } from "@/lib/utils";
import { getStoreById } from "@/lib/stores";
import { affiliateCookieMatchesStore, affiliateCookieName } from "@/lib/affiliate-settings.utils";
import {
  formatCustomCheckoutAmount,
  resolveProductCheckoutPrice,
} from "@/lib/custom-product-amount";
import {
  appendCheckoutCustomData,
  checkoutCustomDataSchema,
} from "@/lib/checkout-custom-data";
import { assertSeatAddOnOrder, resolveCheckoutConfiguration, SeatAddOnError } from "@/lib/seat-addons";

const schema = z.object({
  productId: z.string().min(1),
  customAmount: z.number().int().min(0).max(1_000_000_000).optional(),
  customerEmail: z.string().email(),
  customerName: z.string().max(120).optional(),
  discountCode: z.string().max(60).optional(),
  affiliateCode: z.string().max(80).optional(),
  marketingOptIn: z.boolean().optional(),
  custom: checkoutCustomDataSchema.optional(),
  /** Ask for Stripe's card form on our page. Ignored without a publishable key. */
  embedded: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid input");
    }
    const loadedProduct = await findProductById(parsed.data.productId);
    const effective = loadedProduct && effectiveProduct(loadedProduct, parsed.data.custom);
    if (!effective || effective.status !== "published") {
      return jsonError("Product not available", 404);
    }
    let resubscribe: Awaited<ReturnType<typeof resolveResubscribe>>;
    try {
      resubscribe = effective.billingType === "subscription"
        ? await resolveResubscribe(
            parsed.data.custom,
            parsed.data.customerEmail,
            effective.id,
          )
        : undefined;
    } catch (resubscribeError) {
      return jsonError(
        resubscribeError instanceof Error ? resubscribeError.message : "Invalid re-subscribe link",
        400,
      );
    }
    const product = resubscribe
      ? { ...effective, trialDays: resubscribe.trialDays }
      : effective;
    if (resubscribe) await noteResubscribeStarted(resubscribe.recordId);
    const basePrice = resolveProductCheckoutPrice(
      product,
      parsed.data.customAmount,
    );
    const { configuration, seatAddOn } = await resolveCheckoutConfiguration(
      product,
      parsed.data.custom,
      basePrice,
    );
    assertSeatAddOnOrder(seatAddOn, configuration, parsed.data.customerEmail);
    const checkoutPrice = configuration.price;
    const store = await getStoreById(product.storeId, product.userId, product.environment);
    if (!store || !(await isCheckoutMethodAllowed(product, store, "stripe", request.headers))) {
      return jsonError("Stripe is not available for this purchase", 409);
    }
    const connection = await getStripeCredentials(
      product.userId,
      product.environment,
      product.storeId
    );
    if (!connection) {
      return jsonError("Seller has not configured Stripe yet", 400);
    }
    const discount = await resolveDiscount(
      product.userId,
      parsed.data.discountCode,
      checkoutPrice,
      product.id,
      product.storeId,
      product.environment
    );
    const cookieJar = await cookies();
    const affiliateCookie = cookieJar.get(affiliateCookieName(product.environment))?.value.split(":");
    const affiliateCode =
      affiliateCookieMatchesStore(
        affiliateCookie?.[0],
        product.userId,
        product.storeId
      )
        ? affiliateCookie?.[1]
        : undefined;
    const affiliate = await findAffiliateByCode(
      product.userId,
      parsed.data.affiliateCode || affiliateCode,
      product.storeId,
      product.environment
    );
    const providerFee = await getProviderFee(
      product.storeId,
      "stripe",
      product.environment,
    );
    const pricing = calculateCheckoutPricing(
      product,
      discount?.amount,
      checkoutPrice,
      providerFee,
    );
    const fullPricing = calculateCheckoutPricing(
      product,
      0,
      checkoutPrice,
      providerFee,
    );
    const subscription = isSubscriptionProduct(product);
    const cadence = getProductBillingCadence(product);
    if (subscription && !cadence) {
      return jsonError("Subscription billing interval is not configured", 400);
    }
    const discountPeriods = subscription
      ? discount?.subscriptionPeriods
      : undefined;
    if (discountPeriods && pricing.total <= 0) {
      return jsonError(
        "A limited-period subscription discount must leave a payable amount",
        400
      );
    }
    if (pricing.total === 0 && !(subscription && product.trialDays > 0)) {
      return jsonError("This purchase is free and does not require payment", 400);
    }
    if (
      discountPeriods &&
      discountPeriods > 1 &&
      cadence?.unit === "week"
    ) {
      return jsonError(
        "Stripe supports a one-period discount for weekly subscriptions. Use monthly billing for multi-period discounts.",
        400
      );
    }
    const limitedSubscriptionDiscount =
      subscription &&
      cadence &&
      discountPeriods &&
      pricing.discountAmount > 0
        ? {
            amountOffCents: fullPricing.total - pricing.total,
            duration: discountPeriods === 1 ? ("once" as const) : ("repeating" as const),
            durationInMonths:
              discountPeriods === 1
                ? undefined
                : cadence.unit === "year"
                  ? cadence.count * 12 * discountPeriods
                  : cadence.count * discountPeriods,
          }
        : undefined;
    if (parsed.data.marketingOptIn) {
      await subscribeCheckoutCustomer(
        product.userId,
        parsed.data.customerEmail,
        parsed.data.customerName,
        product.environment
      );
    }
    const order = await createOrder({
      id: uid(),
      userId: product.userId,
      storeId: product.storeId,
      productId: product.id,
      productName: product.name,
      variantId: product.variantId,
      variantName: product.variantName,
      productDescription: product.description,
      productPrice: checkoutPrice,
      deliveryContent: product.deliveryContent,
      productFiles: product.productFiles,
      githubRepoOwner: product.githubRepoOwner,
      githubRepoName: product.githubRepoName,
      amount: pricing.total,
      currency: product.currency,
      status: "pending",
      customerEmail: parsed.data.customerEmail,
      customerName: parsed.data.customerName,
      custom: configuration.custom,
      discountCode: discount?.code,
      discountAmount: pricing.discountAmount,
      transactionFeeAmount: pricing.transactionFeeAmount,
      affiliateId: affiliate?.id,
      environment: connection.mode,
      gateway: "stripe",
      createdAt: new Date().toISOString(),
      githubAccessStatus:
        product.githubRepoOwner && product.githubRepoName
          ? "pending"
          : "not_required",
      githubAccessManaged: false,
    });
    const successUrl = await getRuntimeAbsoluteUrl(
      `/api/payments/stripe/complete?orderId=${encodeURIComponent(order.id)}&session_id={CHECKOUT_SESSION_ID}`,
      request.url
    );
    const cancelParams = new URLSearchParams({ cancelled: "1" });
    if (parsed.data.customAmount !== undefined) {
      cancelParams.set(
        "amount",
        formatCustomCheckoutAmount(parsed.data.customAmount),
      );
    }
    appendCheckoutCustomData(cancelParams, configuration.custom);
    const cancelUrl = await getRuntimeAbsoluteUrl(
      `${getProductPublicPath(product)}?${cancelParams.toString()}`,
      request.url
    );
    const recurringAmountCents = limitedSubscriptionDiscount
      ? fullPricing.total
      : pricing.total > 0
        ? pricing.total
        : fullPricing.total;
    if (recurringAmountCents <= 0) {
      return jsonError("Subscription price must be greater than zero", 400);
    }
    const embedded = Boolean(parsed.data.embedded && connection.publishableKey);
    let session: Awaited<ReturnType<typeof createStripeCheckoutSession>>;
    try {
      session = await createStripeCheckoutSession({
        secretKey: connection.secretKey,
        mode: connection.mode,
        orderId: order.id,
        productName: product.name,
        amountCents: recurringAmountCents,
        currency: product.currency,
        customerEmail: parsed.data.customerEmail,
        automaticTax: Boolean(store.stripeTaxEnabled),
        embedded,
        successUrl,
        cancelUrl,
        subscription:
          subscription && cadence
            ? {
                interval: toStripeIntervalUnit(cadence.unit),
                intervalCount: cadence.count,
                trialDays: product.trialDays,
                discount: limitedSubscriptionDiscount,
              }
            : undefined,
        metadata: {
          productId: product.id,
          billingType: product.billingType,
          ...(discountPeriods
            ? { discountPeriods: String(discountPeriods) }
            : {}),
          ...(subscription
            ? {
                recurringAmountCents: String(recurringAmountCents),
                regularTransactionFeeAmount: String(
                  fullPricing.transactionFeeAmount,
                ),
              }
            : {}),
        },
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Stripe could not create the Checkout Session";
      await updateOrder(order.id, {
        status: "failed",
        paymentFailureDetails: formatPaymentFailureDetails("Stripe", message),
      });
      throw error;
    }
    await updateOrder(order.id, { stripeCheckoutSessionId: session.id });
    await notifyInvoiceCreated({
      ...order,
      stripeCheckoutSessionId: session.id,
    });
    if (embedded) {
      if (!session.client_secret) {
        throw new Error("Stripe did not return a card form");
      }
      return Response.json({
        orderId: order.id,
        sessionId: session.id,
        clientSecret: session.client_secret,
        publishableKey: connection.publishableKey,
      });
    }
    if (!session.url) throw new Error("Stripe did not return a Checkout URL");
    return Response.json({ orderId: order.id, checkoutUrl: session.url });
  } catch (error) {
    if (error instanceof SeatAddOnError) return jsonError(error.message, 400);
    const message =
      error instanceof Error ? error.message : "Failed to start Stripe Checkout";
    console.error("stripe create-session error:", message);
    return jsonError(message, 500);
  }
}
