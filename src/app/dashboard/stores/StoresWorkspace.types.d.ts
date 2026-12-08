import type { Store } from "@/lib/types";

export interface StoresWorkspaceProps {
  initialStores: Store[];
  activeStoreId: string;
  primaryStoreId: string;
  environment: import("@/lib/types").PayPalMode;
}

export interface StoresApiResponse {
  store?: Store;
  error?: string;
}
