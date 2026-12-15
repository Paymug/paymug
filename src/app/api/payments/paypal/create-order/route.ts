import { isCheckoutMethodAllowed } from "@/lib/payment-methods";
import { z } from "zod";
import { effectiveProduct } from "@/lib/product-variants";
import { cookies } from "next/headers";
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
import { getPayPalCredentials } from "@/lib/payment-credentials";
import { notifyInvoiceCreated } from "@/lib/notification-events";
import { formatPaymentFailureDetails } from "@/lib/payment-failure.utils";
import { createPayPalOrder } from "@paymug/plugin-paypal/api";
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

const schema = z.object({
  productId: z.string().min(1),
  customAmount: z.number().int().min(0).max(1_000_000_000).optional(),
  customerEmail: z.string().email().optional(),
  customerName: z.string().max(120).optional(),
  discountCode: z.string().max(60).optional(),
  affiliateCode: z.string().max(80).optional(),
  marketingOptIn: z.boolean().optional(),
  custom: checkoutCustomDataSchema.optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid input");
    }

    const loadedProduct = await findProductById(parsed.data.productId);
    const product = loadedProduct && effectiveProduct(loadedProduct, parsed.data.custom);
    if (!product || product.status !== "published") {
      return jsonError("Product not available", 404);
    }
    if (product.billingType === "subscription") {
      return jsonError(
        "This product is a subscription. Use subscription checkout instead.",
        400
      );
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
    if (seatAddOn && !parsed.data.customerEmail) {
      return jsonError("Email is required to buy extra seats", 400);
    }
    assertSeatAddOnOrder(
      seatAddOn,
      configuration,
      parsed.data.customerEmail ?? "",
    );
    const checkoutPrice = configuration.price;
    const store = await getStoreById(product.storeId, product.userId, product.environment);
    if (!store || !(await isCheckoutMethodAllowed(product, store, "paypal", req.headers))) {
      return jsonError("PayPal is not available for this purchase", 409);
    }

    const conn = await getPayPalCredentials(
      product.userId,
      product.environment,
      product.storeId
    );
    if (!conn) {
      return jsonError("Seller has not configured PayPal yet", 400);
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
    const affiliateCookie = cookieJar
      .get(affiliateCookieName(product.environment))
      ?.value.split(":");
    const cookieAffiliateCode =
      affiliateCookieMatchesStore(
        affiliateCookie?.[0],
        product.userId,
        product.storeId
      )
        ? affiliateCookie?.[1]
        : undefined;
    const affiliate = await findAffiliateByCode(
      product.userId,
      parsed.data.affiliateCode || cookieAffiliateCode,
      product.storeId,
      product.environment
    );
    const providerFee = await getProviderFee(
      product.storeId,
      "paypal",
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

    if (parsed.data.marketingOptIn && parsed.data.customerEmail) {
      await subscribeCheckoutCustomer(
        product.userId,
        parsed.data.customerEmail,
        parsed.data.customerName,
        product.environment
      );
    }

    const orderId = uid();
    const order = await createOrder({
      id: orderId,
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
      customerEmail: parsed.data.customerEmail ?? "",
      customerName: parsed.data.customerName,
      custom: configuration.custom,
      discountCode: discount?.code,
      discountAmount: pricing.discountAmount,
      transactionFeeAmount: pricing.transactionFeeAmount,
      affiliateId: affiliate?.id,
      environment: conn.mode,
      gateway: "paypal",
      createdAt: new Date().toISOString(),
      githubAccessStatus:
        product.githubRepoOwner && product.githubRepoName
          ? "pending"
          : "not_required",
      githubAccessManaged: false,
    });

    const returnUrl = await getRuntimeAbsoluteUrl(
      `/checkout/success?orderId=${order.id}`,
      req.url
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
      req.url
    );
    let paypalOrder: Awaited<ReturnType<typeof createPayPalOrder>>;
    try {
      paypalOrder = await createPayPalOrder({
        clientId: conn.clientId,
        clientSecret: conn.clientSecret,
        mode: conn.mode,
        amountCents: pricing.total,
        currency: product.currency,
        productName: product.name,
        customId: order.id,
        returnUrl,
        cancelUrl,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "PayPal could not create the order";
      await updateOrder(order.id, {
        status: "failed",
        paymentFailureDetails: formatPaymentFailureDetails("PayPal", message),
      });
      throw error;
    }

    await updateOrder(order.id, { paypalOrderId: paypalOrder.id });
    await notifyInvoiceCreated({
      ...order,
      paypalOrderId: paypalOrder.id,
    });

    return Response.json({
      orderId: order.id,
      paypalOrderId: paypalOrder.id,
      clientId: conn.clientId,
      mode: conn.mode,
      amount: pricing.total,
      discountAmount: pricing.discountAmount,
      transactionFeeAmount: pricing.transactionFeeAmount,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to create order";
    console.error("create-order error:", message);
    return jsonError(message, 500);
  }
}
