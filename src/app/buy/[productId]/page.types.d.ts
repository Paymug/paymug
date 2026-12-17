import type { Product } from "@/lib/types";
import type { CheckoutSearchParams } from "@/lib/checkout-custom-data.types";

export interface BuyPageSearchParams extends CheckoutSearchParams {
  cancelled?: string;
  discount?: string;
  preview?: string;
  ref?: string;
  popup?: string;
  /** Embed only: which side the product content sits on. */
  content?: string;
  /** Embed only: the seller page, and whether this is a dashboard preview. */
  from?: string;
  amount?: string;
}

export interface BuyPageProps {
  params: Promise<{ productId: string }>;
  searchParams: Promise<BuyPageSearchParams>;
}

export interface CheckoutPageOptions {
  /** The address redirects go to; the product page by default. */
  pathFor?(product: Pick<Product, "id" | "slug" | "environment">): string;
  /** Lets the owner open a draft with `?preview`. */
  allowPreview?: boolean;
  /** Sends an id address to the slug one. False for the embed, which names products by id. */
  followSlug?: boolean;
}
