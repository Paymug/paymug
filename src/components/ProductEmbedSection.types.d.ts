import type { PayPalMode } from "@/lib/types";

export interface ProductEmbedSectionProps {
  /** The product id: unlike the slug, it never changes. */
  product: string;
  environment: PayPalMode;
  published: boolean;
  /** Where the store is served from; this page's address when unknown. */
  origin?: string;
}
