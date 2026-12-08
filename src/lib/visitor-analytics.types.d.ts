import type { ChartPoint } from "@/components/dashboard/charts.types";
import type { DashboardInterval } from "@/app/dashboard/dashboard-overview.types";
import type { Order, Product } from "./types";

export type AnalyticsDimension =
  | "pages"
  | "sources"
  | "devices"
  | "operatingSystems"
  | "cities"
  | "countries";

export type AnalyticsDimensionFilters = Record<AnalyticsDimension, string[]>;

export type AnalyticsProduct = Pick<Product, "id" | "name" | "slug">;

export type AnalyticsOrder = Pick<
  Order,
  "productId" | "status" | "amount" | "paidAt" | "createdAt"
>;

export interface VisitorEvent {
  id: string;
  storeId: string;
  environment: "sandbox" | "live";
  visitorId: string;
  path: string;
  source: string;
  device: string;
  os: string;
  city: string;
  country: string;
  createdAt: string;
}

export interface RecordVisitorEventInput {
  storeId: string;
  environment: "sandbox" | "live";
  visitorId: string;
  path: string;
  source: string;
  device: string;
  os: string;
  city: string;
  country: string;
}

export interface AnalyticsBreakdownItem {
  value: string;
  label: string;
  visits: number;
  share: number;
}

export interface VisitorAnalyticsSummary {
  visits: number;
  uniqueVisitors: number;
  previousVisits: number;
  previousUniqueVisitors: number;
  visitsDelta: number | null;
  uniqueVisitorsDelta: number | null;
  series: ChartPoint[];
  previousSeries: ChartPoint[];
  uniqueVisitorSeries: ChartPoint[];
  previousUniqueVisitorSeries: ChartPoint[];
  sources: AnalyticsBreakdownItem[];
  pages: AnalyticsBreakdownItem[];
  devices: AnalyticsBreakdownItem[];
  operatingSystems: AnalyticsBreakdownItem[];
  cities: AnalyticsBreakdownItem[];
  countries: AnalyticsBreakdownItem[];
}

export interface BuildVisitorAnalyticsInput {
  events: VisitorEvent[];
  startDate: string;
  endDate: string;
  interval: DashboardInterval;
  products: AnalyticsProduct[];
  productId: string;
  filters: AnalyticsDimensionFilters;
}

export interface BuildAnalyticsCommerceSeriesInput {
  orders: AnalyticsOrder[];
  startDate: string;
  endDate: string;
  interval: DashboardInterval;
  productId: string;
  metric: "orders" | "revenue";
}
