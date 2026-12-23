import type { FeatureRecord } from "@/lib/feature-records.types";

import type { DashboardFilterProps } from "@/app/dashboard/dashboard-overview.types";

export type DashboardPeriod = Omit<DashboardFilterProps, "products">;

export interface SubscriptionsViewProps {
  records: FeatureRecord[];
  period: DashboardPeriod;
  onCreate?(): void;
  createLabel?: string;
  onEdit(record: FeatureRecord): void;
  onDelete(record: FeatureRecord): void;
}
