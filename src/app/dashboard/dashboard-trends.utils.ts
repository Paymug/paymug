import type { ChartPoint } from "@/components/dashboard/charts.types";
import {
  buildBuckets,
  type SubscriptionInterval,
} from "@/components/dashboard/subscriptions-view.utils";
import { getPreviousAnalyticsRange } from "@/lib/visitor-analytics.utils";
import type { TrendMetric, TrendPoint } from "./dashboard-trends.types";

interface Range {
  startDate: string;
  endDate: string;
}

function total(points: TrendPoint[]) {
  if (points.some((point) => point.id !== undefined)) {
    return new Set(points.map((point) => point.id)).size;
  }
  return points.reduce((sum, point) => sum + (point.value ?? 1), 0);
}

/** The metric over a range; `hour` narrows a single day to one hour. */
export function getTrendValue(
  metric: TrendMetric,
  { startDate, endDate }: Range,
  hour?: string,
): number {
  const inside = ({ at }: TrendPoint) => {
    const day = at.slice(0, 10);
    if (day > endDate) return false;
    if (metric.cumulative) {
      return hour === undefined || day < endDate || at.slice(11, 13) <= hour;
    }
    return (
      day >= startDate && (hour === undefined || at.slice(11, 13) === hour)
    );
  };
  const value = total(metric.points.filter(inside));
  if (!metric.per) return value;
  const divisor = total(metric.per.filter(inside));
  if (!divisor) return 0;
  return metric.format === "percent"
    ? (value / divisor) * 100
    : Math.round(value / divisor);
}

/** A single day is charted by the hour. */
function buildSeries(
  metric: TrendMetric,
  range: Range,
  interval: SubscriptionInterval,
): ChartPoint[] {
  if (range.startDate === range.endDate) {
    return Array.from({ length: 24 }, (_, index) => {
      const hour = String(index).padStart(2, "0");
      return {
        label: `${hour}:00`,
        value: getTrendValue(metric, range, hour),
      };
    });
  }
  return buildBuckets(
    { startKey: range.startDate, endKey: range.endDate },
    interval,
  ).map((bucket) => ({
    label: bucket.label,
    date: bucket.startKey,
    value: getTrendValue(metric, {
      startDate: bucket.startKey,
      endDate: bucket.endKey,
    }),
  }));
}

export function buildTrendSeries(
  metric: TrendMetric,
  range: Range,
  interval: SubscriptionInterval,
) {
  const previous = getPreviousAnalyticsRange(range.startDate, range.endDate);
  return {
    data: buildSeries(metric, range, interval),
    comparisonData: buildSeries(metric, previous, interval),
  };
}
