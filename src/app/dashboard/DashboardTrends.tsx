"use client";

import { useState } from "react";
import { CustomSelect } from "@/components/CustomSelect";
import { AreaChart } from "@/components/dashboard/charts";
import { dashboardCardClass } from "@/components/dashboard/dashboard.styles";
import {
  intervalOptions,
  type SubscriptionInterval,
} from "@/components/dashboard/subscriptions-view.utils";
import { formatChartValue } from "@/components/dashboard/utils";
import { DashboardDateRangePicker } from "./DashboardDateRangePicker";
import { buildTrendSeries, getTrendValue } from "./dashboard-trends.utils";
import type { DashboardTrendsProps } from "./dashboard-trends.types";

export function DashboardTrends({
  period,
  metrics,
  currency,
  actions,
}: DashboardTrendsProps) {
  const [interval, setInterval] = useState<SubscriptionInterval>("daily");
  const [metricKey, setMetricKey] = useState(metrics[0].key);
  const metric = metrics.find((item) => item.key === metricKey) ?? metrics[0];
  const series = buildTrendSeries(metric, period, interval);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-6">
        <DashboardDateRangePicker
          key={`${period.startDate}:${period.endDate}`}
          {...period}
          products={[]}
        />
        {period.startDate !== period.endDate && (
          <CustomSelect
            value={interval}
            onValueChange={(value) =>
              setInterval(value as SubscriptionInterval)
            }
            options={intervalOptions}
            variant="plain"
            ariaLabel="Chart interval"
            triggerClassName="text-sm"
          />
        )}
        </div>
        {actions}
      </div>

      <div className="mt-5">
        <AreaChart
          data={series.data}
          comparisonData={series.comparisonData}
          height={220}
          fillOpacity={0.025}
          valueFormat={metric.format}
          currency={metric.format === "money" ? currency : undefined}
          title={metric.label}
        />
      </div>

      <div
        className={`${dashboardCardClass} mt-6 grid grid-cols-1 overflow-hidden sm:grid-cols-3`}
      >
        {metrics.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setMetricKey(item.key)}
            aria-pressed={metric.key === item.key}
            className={`cursor-pointer border-t-2 border-r border-r-[#e8e8ee] px-7 py-6 text-left transition last:border-r-0 hover:bg-[#fafafd] ${
              metric.key === item.key
                ? "border-t-accent"
                : "border-t-transparent"
            }`}
          >
            <p className="text-3xl font-medium tracking-[-0.03em] tabular-nums text-[#27272f]">
              {formatChartValue(
                getTrendValue(item, period),
                item.format,
                currency,
              )}
            </p>
            <p className="mt-2 text-sm text-muted">{item.label}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
