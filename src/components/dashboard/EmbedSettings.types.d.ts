import type { PayPalMode, ProductSummary } from "@/lib/types";

export interface EmbedSettingsProps {
  products: ProductSummary[];
  environment: PayPalMode;
  /** Where the store is served from; this page's address when unknown. */
  origin?: string;
}

export interface EmbedCustomField {
  id: number;
  key: string;
  value: string;
}
