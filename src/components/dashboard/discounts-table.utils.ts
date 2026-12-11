import type { FeatureRecord } from "@/lib/feature-records.types";
import type {
  DiscountState,
  DiscountStatusFilter,
} from "./DiscountsTable.types";

/** A date-only value ("2026-12-31") counts as the whole day, so the end date is inclusive. */
function endOfDay(value: string): number {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T23:59:59.999`).getTime()
    : new Date(value).getTime();
}

function startOfDay(value: string): number {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`).getTime()
    : new Date(value).getTime();
}

export function getDiscountStatus(
  record: FeatureRecord,
  now = Date.now(),
): DiscountState {
  if (record.status === "disabled") return "disabled";
  const expiresAt = String(record.data.expiresAt || "");
  if (expiresAt && endOfDay(expiresAt) < now) return "expired";
  const startsAt = String(record.data.startsAt || "");
  if (startsAt && startOfDay(startsAt) > now) return "scheduled";
  return "active";
}

export function getDiscountStatusLabel(state: DiscountState): string {
  return state.charAt(0).toUpperCase() + state.slice(1);
}

export function getDiscountAmountLabel(
  record: FeatureRecord,
  formatMoney: (cents: number) => string,
): string {
  const value = Number(record.data.value || 0);
  if (record.data.type === "fixed") return formatMoney(Math.round(value * 100));
  return `${value}%`;
}

export function filterDiscounts(
  records: FeatureRecord[],
  query: string,
  status: DiscountStatusFilter,
): FeatureRecord[] {
  const search = query.trim().toLowerCase();
  return records.filter((record) => {
    if (status !== "all" && getDiscountStatus(record) !== status) return false;
    if (!search) return true;
    return (
      record.title.toLowerCase().includes(search) ||
      (record.subtitle || "").toLowerCase().includes(search)
    );
  });
}
