import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { checkoutReminders } from "@/db/schema";
import { appendCheckoutCustomData } from "./checkout-custom-data";
import { renderCheckoutReminderEmail } from "./checkout-reminder-email";
import { sendCloudflareEmailStrict } from "./cloudflare-email";
import { sendAndLogOrderEmail } from "./order-email-log";
import { getProductPublicPath } from "./product-paths";
import { getRuntimeAbsoluteUrl } from "./runtime-env";
import type { getStoreById } from "./stores";
import type { Order, PayPalMode } from "./types";

/**
 * Emails one "finish your checkout" reminder and stops the automatic one for
 * the same buyer and product. Throws when the email cannot be sent.
 */
export async function sendCheckoutReminder(input: {
  store: NonNullable<Awaited<ReturnType<typeof getStoreById>>>;
  environment: PayPalMode;
  product: { id: string; slug: string; name: string };
  email: string;
  name?: string | null;
  /** The unfinished order, when there is one; the email is logged on it. */
  order?: Order;
  requestUrl: string;
}) {
  const { store, environment, product, order } = input;
  const path = getProductPublicPath({
    id: product.id,
    slug: product.slug,
    environment,
  });
  const query = new URLSearchParams();
  if (order) appendCheckoutCustomData(query, order.custom);
  const content = {
    ...renderCheckoutReminderEmail(
      {
        subject: store.abandonedCheckoutEmailSubject ?? null,
        body: store.abandonedCheckoutEmailBody ?? null,
      },
      {
        name: input.name ?? null,
        email: input.email,
        productName: order?.productName ?? product.name,
        storeName: store.name,
        checkoutUrl: await getRuntimeAbsoluteUrl(
          query.size ? `${path}?${query}` : path,
          input.requestUrl,
        ),
      },
    ),
    to: input.email,
  };
  const send = () =>
    sendCloudflareEmailStrict(content, {
      environment,
      name: store.name,
      replyTo: store.emailReplyTo || store.emailFrom,
    });
  if (order) {
    await sendAndLogOrderEmail(order, "checkout_reminder", content, send);
  } else {
    await send();
  }

  const now = new Date().toISOString();
  const db = await getDb();
  await db
    .update(checkoutReminders)
    .set({ sentAt: now, updatedAt: now })
    .where(
      and(
        eq(checkoutReminders.storeId, store.id),
        eq(checkoutReminders.productId, product.id),
        eq(checkoutReminders.environment, environment),
        eq(checkoutReminders.customerEmail, input.email.trim().toLowerCase()),
        isNull(checkoutReminders.sentAt),
      ),
    );
}
