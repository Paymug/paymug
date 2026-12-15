import { isCheckoutMethodAllowed } from "@/lib/payment-methods";
import { cookies } from "next/headers";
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
import {
  getPluginConnection,
  getPluginWebhookPath,
} from "@/lib/payment-plugins/host";
import {
  getPluginSettings,
  missingPluginSettings,
} from "@/lib/payment-plugins/settings";
import { notifyInvoiceCreated } from "@/lib/notification-events";
import { sendTransferPendingEmail } from "@/lib/transactional-emails";
import { isSubscriptionProduct } from "@/lib/product-billing";
import { getProviderFee } from "@/lib/payment-fees";
import { calculateCheckoutPricing } from "@/lib/product-pricing";
import { getProductPublicPath } from "@/lib/product-paths";
import { getRuntimeAbsoluteUrl } from "@/lib/runtime-env";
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
import {
  chargeFields,
  resolvePluginCharge,
} from "@/lib/payment-plugins/charge";

const schema = z.object({
  productId: z.string().min(1),
  customAmount: z.number().int().min(0).max(1_000_000_000).optional(),
  customerEmail: z.string().email(),
  customerName: z.string().max(120).optional(),
  discountCode: z.string().max(60).optional(),
  affiliateCode: z.string().max(80).optional(),
  marketingOptIn: z.boolean().optional(),
  custom: checkoutCustomDataSchema.optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider } = await params;
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid input");
    }
    const loadedProduct = await findProductById(parsed.data.productId);
    const product = loadedProduct && effectiveProduct(loadedProduct, parsed.data.custom);
    if (!product || product.status !== "published") {
      return jsonError("Product not available", 404);
    }
    if (isSubscriptionProduct(product)) {
      return jsonError("Use subscription checkout for this product", 400);
    }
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
    if (!store || !(await isCheckoutMethodAllowed(product, store, provider, request.headers))) {
      return jsonError("This payment provider is not available for this purchase", 409);
    }
    const connection = await getPluginConnection(provider, product.environment);
    if (!connection) {
      return jsonError("Seller has not configured this payment provider yet", 400);
    }
    const { plugin, context } = connection;
    const settings = await getPluginSettings(plugin, product.storeId, product.environment);
    if (missingPluginSettings(plugin, settings).length) {
      return jsonError("Seller has not configured this payment provider yet", 400);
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
      provider,
      product.environment,
    );
    const pricing = calculateCheckoutPricing(
      product,
      discount?.amount,
      checkoutPrice,
      providerFee,
    );
    if (pricing.total === 0) {
      return jsonError("This purchase is free and does not require payment", 400);
    }
    const charge = await resolvePluginCharge(plugin, settings, product, pricing.total);
    if (!charge) {
      return jsonError(`${plugin.name} cannot take this payment`, 400);
    }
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
      ...chargeFields(charge),
      status: "pending",
      customerEmail: parsed.data.customerEmail,
      customerName: parsed.data.customerName,
      custom: configuration.custom,
      discountCode: discount?.code,
      discountAmount: pricing.discountAmount,
      transactionFeeAmount: pricing.transactionFeeAmount,
      affiliateId: affiliate?.id,
      environment: context.mode,
      gateway: provider,
      createdAt: new Date().toISOString(),
      githubAccessStatus:
        product.githubRepoOwner && product.githubRepoName
          ? "pending"
          : "not_required",
      githubAccessManaged: false,
    });
    const successUrl = await getRuntimeAbsoluteUrl(
      `/checkout/success?orderId=${encodeURIComponent(order.id)}`,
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
    const webhookUrl = await getRuntimeAbsoluteUrl(
      getPluginWebhookPath(provider, product.userId, context.mode),
      request.url
    );
    // Transfers have no hosted page: the order page shows where to send money.
    const session = plugin.createCheckout
      ? await plugin.createCheckout(context, {
          orderId: order.id,
          productName: product.name,
          amount: charge.amount,
          currency: charge.currency,
          customerEmail: parsed.data.customerEmail,
          customerName: parsed.data.customerName,
          successUrl,
          cancelUrl,
          webhookUrl,
        })
      : {
          url: successUrl,
          fields: undefined,
          paymentId: undefined,
          embed: undefined,
        };
    if (session.paymentId) {
      await updateOrder(order.id, { providerPaymentId: session.paymentId });
    }
    await notifyInvoiceCreated(order);
    if (plugin.transfer) await sendTransferPendingEmail(order, request.url);
    return Response.json({
      orderId: order.id,
      checkoutUrl: session.url,
      fields: session.fields,
      embed: session.embed && { ...session.embed, successUrl },
    });
  } catch (error) {
    if (error instanceof SeatAddOnError) return jsonError(error.message, 400);
    const message =
      error instanceof Error ? error.message : "Failed to start checkout";
    console.error(`${provider} create-session error:`, message);
    return jsonError(message, 500);
  }
}
