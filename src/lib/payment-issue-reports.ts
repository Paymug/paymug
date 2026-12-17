import "server-only";

import { sendCloudflareEmail } from "./cloudflare-email";
import { findProductById } from "./db";
import { findUserById } from "./db";
import { createFeatureRecord, listFeatureRecords } from "./feature-records";
import { createNotificationSafely } from "./notifications";
import type { PayPalMode } from "./types";
import { storeProductFile } from "./product-file-storage";
import { getStoreById } from "./stores";
import { renderEmailLayout } from "./transactional-email-templates";
import { absoluteUrl, uid } from "./utils";

export const maxIssueImages = 3;
export const maxIssueDescription = 2000;

/** A buyer's report that paying did not work, sent to the seller. */
export async function reportPaymentIssue(input: {
  productId: string;
  description: string;
  email?: string;
  images: File[];
}) {
  const product = await findProductById(input.productId);
  if (!product) throw new Error("Product not found");
  const description = input.description.trim().slice(0, maxIssueDescription);
  if (description.length < 10) {
    throw new Error("Describe the problem in a few words");
  }
  if (input.images.length > maxIssueImages) {
    throw new Error(`Attach up to ${maxIssueImages} screenshots`);
  }
  const email = input.email?.trim().slice(0, 200) || "";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email");
  }

  const paths: string[] = [];
  for (const image of input.images) {
    const stored = await storeProductFile(image, product.userId, "description");
    paths.push(
      `/api/product-files/image?key=${encodeURIComponent(stored.storageKey)}`,
    );
  }
  const links = paths.map((path) => absoluteUrl(path));
  await createFeatureRecord(product.userId, "payment-reports", {
    environment: product.environment,
    title: product.name,
    subtitle: email,
    status: "open",
    data: {
      storeId: product.storeId,
      productId: product.id,
      description,
      images: paths.join("\n"),
    },
  });

  const who = email || "A buyer";
  await createNotificationSafely(product.userId, {
    environment: product.environment,
    type: "payment_issue",
    title: "Payment issue reported",
    message: `${who} reported a problem paying for ${product.name}: ${description.slice(0, 200)}`,
    href: "/dashboard/reports",
    sourceKey: `payment-issue:${uid()}`,
  });

  const [user, store] = await Promise.all([
    findUserById(product.userId),
    getStoreById(product.storeId, product.userId, product.environment).catch(
      () => undefined,
    ),
  ]);
  if (user) {
    const storeName = store?.name || user.storeName;
    const layout = renderEmailLayout({
      storeName,
      storeLogo: store?.logoImageUrl,
      eyebrow: "Payment issue",
      title: "A buyer could not pay",
      intro: `${who} reported a problem at checkout for ${product.name}.`,
      rows: [
        { label: "Product", value: product.name },
        { label: "Buyer email", value: email || "Not given" },
        ...links.map((link, index) => ({
          label: `Screenshot ${index + 1}`,
          value: link,
        })),
      ],
      detailTitle: "What they said",
      detail: description,
      footer: `This store notification was sent by ${storeName}.`,
    });
    await sendCloudflareEmail(
      {
        to: user.email,
        subject: `Payment issue reported — ${product.name}`,
        ...layout,
      },
      {
        name: storeName,
        replyTo: email || undefined,
      },
    );
  }
}

export interface PaymentReport {
  id: string;
  productName: string;
  email: string;
  description: string;
  status: "open" | "resolved";
  /** Paths of the screenshots. */
  images: string[];
  createdAt: string;
}

/** Reports buyers sent for one store, newest first. */
export async function listPaymentReports(
  userId: string,
  storeId: string,
  environment: PayPalMode,
): Promise<PaymentReport[]> {
  const records = await listFeatureRecords(
    userId,
    "payment-reports",
    environment,
  );
  return records
    .filter((record) => record.data.storeId === storeId)
    .map((record) => ({
      id: record.id,
      productName: record.title,
      email: record.subtitle || "",
      description: String(record.data.description || ""),
      status: record.status === "resolved" ? "resolved" : "open",
      images: String(record.data.images || "").split("\n").filter(Boolean),
      createdAt: record.createdAt,
    }));
}
