import type { FeatureRecord } from "@/lib/feature-records.types";

export type DiscountStatusFilter =
  | "all"
  | "active"
  | "scheduled"
  | "expired"
  | "disabled";

export type DiscountState = Exclude<DiscountStatusFilter, "all">;

export interface DiscountsTableProps {
  records: FeatureRecord[];
  busy: boolean;
  onEdit: (record: FeatureRecord) => void;
  onToggleStatus: (record: FeatureRecord) => void;
  onDuplicate: (record: FeatureRecord) => void;
  onDelete: (record: FeatureRecord) => void;
}
