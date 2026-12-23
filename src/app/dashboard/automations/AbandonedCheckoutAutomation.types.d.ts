import type { Product } from "@/lib/types";

export interface AbandonedCheckoutAutomationProps {
  initialEnabled: boolean;
  initialSubject?: string;
  initialBody?: string;
  storeName: string;
  products: Pick<Product, "id" | "name" | "slug" | "environment">[];
}
