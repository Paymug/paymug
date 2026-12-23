import type { DashboardPeriod } from "@/components/dashboard/SubscriptionsView.types";
import type { ChartValueFormat } from "@/components/dashboard/charts.types";
import type { ReactNode } from "react";

export interface TrendPoint {
  /** When it happened, on the user's clock. */
  at: string;
  /** Added up; 1 for a plain count. */
  value?: number;
  /** Counts each id once instead of adding values. */
  id?: string;
}

export interface TrendMetric {
  key: string;
  label: string;
  format: ChartValueFormat;
  points: TrendPoint[];
  /** Divides by these, for averages and rates. */
  per?: TrendPoint[];
  /** Counts everything up to the end of each step, not only inside it. */
  cumulative?: boolean;
}

export interface DashboardTrendsProps {
  period: DashboardPeriod;
  metrics: TrendMetric[];
  currency?: string;
  /** Main buttons, on the right of the dropdown row. */
  actions?: ReactNode;
}
