import type { DataTableColumn } from "./data-table.types";

export const orderColumns: DataTableColumn[] = [
  { id: "date", label: "Date", width: 150 },
  { id: "status", label: "Status", width: 120 },
  { id: "customer", label: "Customer", width: 200 },
  { id: "source", label: "Source", width: 160 },
  { id: "city", label: "City", width: 130 },
  { id: "country", label: "Country", width: 130 },
  { id: "product", label: "Product", width: 220 },
  { id: "revenue", label: "Revenue", width: 120, align: "right" },
];

export const customerColumns: DataTableColumn[] = [
  { id: "firstSeen", label: "First seen", width: 130 },
  { id: "name", label: "Name", width: 200 },
  { id: "source", label: "Source", width: 160 },
  { id: "city", label: "City", width: 130 },
  { id: "country", label: "Country", width: 130 },
  { id: "status", label: "Status", width: 120 },
  { id: "subscriptions", label: "Subscriptions", width: 140 },
  { id: "orders", label: "Orders", width: 90 },
  { id: "mrr", label: "MRR", width: 110 },
  { id: "revenue", label: "Revenue", width: 120 },
];

export const licenseColumns: DataTableColumn[] = [
  { id: "license", label: "License", width: 200 },
  { id: "status", label: "Status", width: 170, minWidth: 150 },
  { id: "expiry", label: "Expiry", width: 130 },
  { id: "customer", label: "Customer", width: 200 },
  { id: "product", label: "Product", width: 200 },
  { id: "firstSeen", label: "First seen", width: 150 },
  { id: "lastActive", label: "Last active", width: 150 },
];

export const productColumns: DataTableColumn[] = [
  { id: "name", label: "Name", width: 260 },
  { id: "price", label: "Price", width: 120 },
  { id: "status", label: "Status", width: 130 },
  { id: "sales", label: "Sales", width: 100 },
  { id: "revenue", label: "Revenue", width: 130 },
  { id: "conversion", label: "Conversion", width: 130 },
];

export const subscriptionColumns: DataTableColumn[] = [
  { id: "order", label: "Order Number", width: 150 },
  { id: "date", label: "Date", width: 150 },
  { id: "status", label: "Status", width: 150 },
  { id: "customer", label: "Customer", width: 220 },
  { id: "product", label: "Product", width: 240 },
  { id: "firstSeen", label: "First seen", width: 150 },
  { id: "lastActive", label: "Last active", width: 150 },
  { id: "revenue", label: "Revenue", width: 150, align: "right" },
];
