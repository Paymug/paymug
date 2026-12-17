import type { Product, Store } from "@/lib/types";

export interface TransactionFeeNoticeProps {
  store: Store;
  /** The products listed on the page. */
  products: Product[];
}
