import type { DataTableState } from "./data-table/use-data-table";
import type { FeatureRecord } from "@/lib/feature-records.types";

export type DiscountStatusFilter =
  | "all"
  | "active"
  | "scheduled"
  | "expired"
  | "disabled";

export type DiscountState = Exclude<DiscountStatusFilter, "all">;

export interface DiscountsTableProps {
  /** Only the matching rows of the page on screen. */
  records: FeatureRecord[];
  table: DataTableState;
  /** Matching discounts across all pages. */
  total: number;
  query: string;
  status: DiscountStatusFilter;
  onQueryChange(query: string): void;
  onStatusChange(status: DiscountStatusFilter): void;
  busy: boolean;
  onEdit: (record: FeatureRecord) => void;
  onToggleStatus: (record: FeatureRecord) => void;
  onDuplicate: (record: FeatureRecord) => void;
  onDelete: (record: FeatureRecord) => void;
}
