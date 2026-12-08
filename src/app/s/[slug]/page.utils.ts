import type { Metadata } from "next";
import { findUserByStoreSlug } from "@/lib/db";
import {
  buildPublicPageMetadata,
  getStoreSocialImagePath,
} from "@/lib/public-page-metadata";
import { getPrimaryStore, getStoreById } from "@/lib/stores";
import { getStorefrontBasePath } from "@/lib/storefront-paths";
import type { StorefrontPageProps } from "./page.types";
import { getRequestMode } from "@/lib/request-mode";

export async function generateStorefrontMetadata({
  params,
}: StorefrontPageProps): Promise<Metadata> {
  const { slug } = await params;
  const seller = await findUserByStoreSlug(slug, await getRequestMode());
  const [store, primaryStore] = await Promise.all([
    seller ? getStoreById(seller.activeStoreId, seller.id, await getRequestMode()) : undefined,
    getPrimaryStore(await getRequestMode()),
  ]);
  return buildStorefrontMetadata(
    slug,
    store
      ? getStorefrontBasePath(store, primaryStore, await getRequestMode()) || "/"
      : "/",
  );
}

export async function buildStorefrontMetadata(
  slug: string,
  canonicalPath: string,
): Promise<Metadata> {
  const seller = await findUserByStoreSlug(slug, await getRequestMode());
  if (!seller) {
    return {
      title: "Store not found",
      robots: { index: false, follow: false },
    };
  }
  const store = await getStoreById(seller.activeStoreId, seller.id, await getRequestMode());
  const storeName = store?.name || seller.storeName;
  const description =
    store?.description.trim() ||
    `Shop digital products, downloads, and subscriptions from ${storeName}.`;

  return buildPublicPageMetadata({
    title: `${storeName} — Digital Products`,
    description,
    canonicalPath,
    siteName: storeName,
    imageUrl: getStoreSocialImagePath(slug),
    imageAlt: `${storeName} store`,
    keywords: [
      storeName,
      `${storeName} products`,
      "digital products",
      "digital downloads",
      "online store",
    ],
  });
}
