import { modePath } from "./store-mode.utils";
import type { Product } from "./types";

export function getProductPublicIdentifier(
  product: Pick<Product, "id" | "slug">,
): string {
  return product.slug.trim() || product.id;
}

export function getProductPublicPath(
  product: Pick<Product, "id" | "slug" | "environment">,
): string {
  return modePath(
    product.environment,
    `/buy/${encodeURIComponent(getProductPublicIdentifier(product))}`,
  );
}
