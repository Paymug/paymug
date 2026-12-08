export interface StoreSubscribeFormProps {
  storeSlug: string;
  mode: import("@/lib/types").PayPalMode;
}

export interface StoreSubscribeResponse {
  subscribed?: boolean;
  error?: string;
}
