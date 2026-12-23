import "server-only";

import { findProductForOrder, findUserById } from "./db";
import { getProductPublicPath } from "./product-paths";
import { getStoreById } from "./stores";
import type { Order, PayPalMode } from "./types";
import { sendAndLogOrderEmail } from "./order-email-log";
import { getOrderCharge } from "./currency.utils";
import { getRuntimeAbsoluteUrl } from "./runtime-env";
import {
  sendCloudflareEmail,
  sendCloudflareEmailStrict,
} from "./cloudflare-email";
import {
  buildOrderPaymentFailedEmail,
  buildSetupTestEmail,
  buildPurchaseConfirmationEmail,
  buildSubscriptionApprovalEmail,
  buildSubscriptionPaymentIssueEmail,
  buildSubscriptionRenewalEmail,
  buildSubscriptionStatusEmail,
  buildTransferPendingEmail,
} from "./transactional-email-templates";
import type {
  EmailSenderOptions,
  OrderPaymentFailedEmailInput,
  PayPalSubscriptionEventEmailInput,
  PurchaseConfirmationEmailInput,
  SubscriptionApprovalEmailInput,
  SubscriptionStatusEmailInput,
  TransactionalEmailContent,
} from "./transactional-email.types";

async function getStoreEmailContext(
  userId: string,
  storeId?: string,
  mode: PayPalMode = "live",
): Promise<{ name: string; logo?: string; sender: EmailSenderOptions }> {
  if (storeId) {
    const store = await getStoreById(storeId, userId, mode);
    if (store) {
      return {
        name: store.name,
        logo: store.logoImageUrl,
        sender: {
          environment: mode,
          name: store.name,
          replyTo: store.emailReplyTo || store.emailFrom,
        },
      };
    }
  }
  const user = await findUserById(userId);
  const fallbackName = user?.storeName || "Paymug";
  return {
    name: fallbackName,
    sender: {
      environment: mode,
      name: fallbackName,
    },
  };
}

async function preparePurchaseConfirmationEmail(
  input: PurchaseConfirmationEmailInput
) {
  const store = await getStoreEmailContext(
    input.order.userId,
    input.order.storeId,
    input.order.environment,
  );
  const receiptUrl = await getRuntimeAbsoluteUrl(
    `/checkout/success?orderId=${encodeURIComponent(input.order.id)}`,
    input.requestUrl
  );
  return {
    content: buildPurchaseConfirmationEmail(
      { ...input, storeLogo: store.logo },
      store.name,
      receiptUrl
    ),
    sender: store.sender,
  };
}

export async function sendPurchaseConfirmationEmail(
  input: PurchaseConfirmationEmailInput
) {
  const { content, sender } = await preparePurchaseConfirmationEmail(input);
  try {
    return await sendAndLogOrderEmail(
      input.order,
      "purchase_confirmation",
      content,
      () => sendCloudflareEmailStrict(content, sender),
    );
  } catch (error) {
    console.error("Cloudflare transactional email failed", error);
    return false;
  }
}

/** Like sendPurchaseConfirmationEmail, but throws when delivery fails. */
export async function resendPurchaseConfirmationEmail(
  input: PurchaseConfirmationEmailInput
) {
  const { content, sender } = await preparePurchaseConfirmationEmail(input);
  return sendAndLogOrderEmail(
    input.order,
    "purchase_confirmation",
    content,
    () => sendCloudflareEmailStrict(content, sender),
  );
}

export async function sendOrderPaymentFailedEmail(
  input: OrderPaymentFailedEmailInput
) {
  const [store, product] = await Promise.all([
    getStoreEmailContext(
      input.order.userId,
      input.order.storeId,
      input.order.environment,
    ),
    findProductForOrder(input.order),
  ]);
  const retryUrl = await getRuntimeAbsoluteUrl(
    product
      ? getProductPublicPath(product)
      : `/p/${encodeURIComponent(input.order.productId)}`,
    input.requestUrl
  );
  const content = buildOrderPaymentFailedEmail(
    { ...input, storeLogo: store.logo },
    store.name,
    retryUrl
  );
  try {
    return await sendAndLogOrderEmail(
      input.order,
      "payment_failed",
      content,
      () => sendCloudflareEmailStrict(content, store.sender),
    );
  } catch (error) {
    console.error("Cloudflare transactional email failed", error);
    return false;
  }
}

export async function sendSubscriptionApprovalEmail(
  input: SubscriptionApprovalEmailInput
) {
  if (
    !input.subscription.subtitle ||
    !input.subscription.data.approvalUrl
  ) {
    return false;
  }
  const store = await getStoreEmailContext(
    input.subscription.userId,
    String(input.subscription.data.storeId || "") || undefined,
    input.subscription.environment,
  );
  return sendCloudflareEmail(
    buildSubscriptionApprovalEmail(
      { ...input, storeLogo: store.logo },
      store.name
    ),
    store.sender
  );
}

export async function sendSubscriptionStatusEmail(
  input: SubscriptionStatusEmailInput
) {
  if (!input.subscription.subtitle) return false;
  const store = await getStoreEmailContext(
    input.subscription.userId,
    String(input.subscription.data.storeId || "") || undefined,
    input.subscription.environment,
  );
  return sendCloudflareEmail(
    buildSubscriptionStatusEmail(
      { ...input, storeLogo: store.logo },
      store.name
    ),
    store.sender
  );
}

export async function sendPayPalSubscriptionEventEmail({
  subscription,
  event,
  isNewPayment,
  previousStatus,
}: PayPalSubscriptionEventEmailInput) {
  if (!subscription.subtitle) return false;
  const store = await getStoreEmailContext(
    subscription.userId,
    String(subscription.data.storeId || "") || undefined,
    subscription.environment,
  );

  if (event.event_type === "PAYMENT.SALE.COMPLETED" && isNewPayment) {
    return sendCloudflareEmail(
      buildSubscriptionRenewalEmail(
        subscription,
        store.name,
        Number(event.resource?.amount?.total || 0),
        event.resource?.amount?.currency || "USD",
        event.create_time,
        store.logo
      ),
      store.sender
    );
  }
  if (event.event_type === "BILLING.SUBSCRIPTION.PAYMENT.FAILED") {
    return sendCloudflareEmail(
      buildSubscriptionPaymentIssueEmail(
        subscription,
        store.name,
        "failed",
        store.logo
      ),
      store.sender
    );
  }
  if (event.event_type === "PAYMENT.SALE.REFUNDED") {
    return sendCloudflareEmail(
      buildSubscriptionPaymentIssueEmail(
        subscription,
        store.name,
        "refunded",
        store.logo
      ),
      store.sender
    );
  }
  if (event.event_type === "PAYMENT.SALE.REVERSED") {
    return sendCloudflareEmail(
      buildSubscriptionPaymentIssueEmail(
        subscription,
        store.name,
        "reversed",
        store.logo
      ),
      store.sender
    );
  }

  const status = subscription.status;
  if (
    status !== previousStatus &&
    ["active", "trialing", "cancelled", "suspended", "expired"].includes(status)
  ) {
    return sendSubscriptionStatusEmail({ subscription, status });
  }
  return false;
}

/** Sends a test message and throws with the delivery error when it fails. */
export async function sendSetupTestEmail(userId: string, to: string) {
  const store = await getStoreEmailContext(userId);
  return sendCloudflareEmailStrict(
    buildSetupTestEmail(to, store.name),
    store.sender
  );
}

/** Sends a pre-built email with the store's name and reply-to. */
export async function sendStoreEmail(
  userId: string,
  storeId: string,
  mode: PayPalMode,
  build: (store: { name: string; logo?: string }) => TransactionalEmailContent,
): Promise<boolean> {
  const store = await getStoreEmailContext(userId, storeId, mode);
  return sendCloudflareEmail(build({ name: store.name, logo: store.logo }), store.sender);
}

/**
 * Link back to the transfer details, for a buyer who leaves before paying.
 * Never throws: a failed email must not fail the checkout.
 */
export async function sendTransferPendingEmail(order: Order, requestUrl: string) {
  try {
    const payUrl = await getRuntimeAbsoluteUrl(
      `/checkout/success?orderId=${encodeURIComponent(order.id)}`,
      requestUrl
    );
    const store = await getStoreEmailContext(order.userId, order.storeId, order.environment);
    const content = buildTransferPendingEmail({
      to: order.customerEmail,
      storeName: store.name,
      storeLogo: store.logo,
      productName: order.productName,
      ...getOrderCharge(order),
      payUrl,
    });
    return await sendAndLogOrderEmail(order, "transfer_pending", content, () =>
      sendCloudflareEmailStrict(content, store.sender)
    );
  } catch (error) {
    console.error("Transfer pending email failed", order.id, error);
    return false;
  }
}
