import type { PayPalMode } from "./types";

export interface EmbedSnippetOptions {
  /** Where embed.js is served from: the store's address. */
  origin: string;
  /** The product id: unlike the slug, it never changes. */
  product: string;
  environment: PayPalMode;
  /** Optional starting values for the buyer's form. */
  email?: string;
  discount?: string;
  variant?: string;
  /** Affiliate code. */
  ref?: string;
  /** Card providers open their form in a pop-up behind a button. */
  popup?: boolean;
  /** Show the product image and description beside the payment box. */
  content?: "left" | "right";
  /** Extra data saved on the order. */
  custom?: Record<string, string>;
}
