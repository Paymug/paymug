import type {
  PayPalEnvironmentAvailability,
} from "@/lib/paypal-environment.types";
import type { PayPalMode } from "@/lib/types";
import type { Store } from "@/lib/types";

export interface DashboardNavProps {
  storeName: string;
  /** Public address of the active store, in the current mode. */
  storeUrl?: string;
  stores: Store[];
  activeStoreId: string;
  userName: string;
  environment: PayPalMode;
  environmentAvailability: PayPalEnvironmentAvailability;
  setupProgress: number;
  affiliatesEnabled: boolean;
  emailCampaignsEnabled: boolean;
  analyticsEnabled: boolean;
  /** Account and store are not known yet. */
  loading?: boolean;
}

export interface DashboardFeatureVisibility {
  affiliatesEnabled: boolean;
  emailCampaignsEnabled: boolean;
  analyticsEnabled: boolean;
}

export type DashboardNavGroupId =
  | "store"
  | "email"
  | "affiliates"
  | "settings";

export interface DashboardNavItem {
  href: string;
  label: string;
  exact?: boolean;
}

export interface DashboardNavGroupConfig {
  id: DashboardNavGroupId;
  label: string;
  defaultOpen?: boolean;
  items: DashboardNavItem[];
}
