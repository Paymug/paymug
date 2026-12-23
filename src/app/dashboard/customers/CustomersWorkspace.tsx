"use client";
import { TableSearch } from "@/components/dashboard/TableSearch";
import { useTableSearch } from "@/components/dashboard/data-table/use-table-search";
import { customerSearchFields } from "../table-search.utils";

import { customerColumns } from "@/components/dashboard/data-table/columns";
import {
  DataTableColgroup,
  DataTableFrame,
  DataTableHeadCell,
  DataTableSettingsCell,
  DataTableSettingsHeadCell,
} from "@/components/dashboard/data-table/DataTableParts";
import { useDataTable } from "@/components/dashboard/data-table/use-data-table";
import { useUrlPaging } from "@/components/dashboard/data-table/use-url-paging";
import { useState } from "react";
import { CustomerAvatar } from "@/components/CustomerAvatar";
import {
  dashboardCardClass,
} from "@/components/dashboard/dashboard.styles";
import {
  badgeBaseClass,
  badgeVariantClasses,
} from "@/components/ui.styles";
import { formatMoney } from "@/lib/format";
import { CustomerActionsMenu } from "./CustomerActionsMenu";
import { CustomerDetailsDrawer } from "./CustomerDetailsDrawer";
import { useTimeZone } from "@/components/dashboard/TimeZoneProvider";
import { formatCustomerDate } from "./customers.utils";
import type {
  CustomerSummary,
  CustomersWorkspaceProps,
} from "./customers.types";

export function CustomersWorkspace({
  customers,
  openCustomer,
  page,
  total,
}: CustomersWorkspaceProps) {
  const timeZone = useTimeZone();
  const [selectedCustomer, setSelectedCustomer] = useState(openCustomer);
  const server = useUrlPaging(page);
  const table = useDataTable("customers", customerColumns, { server });
  const search = useTableSearch();
  const shown = search.filter(customers, customerSearchFields);

  return (
    <>
      <div className="mt-8 flex">
        <TableSearch
          value={search.query}
          onChange={search.setQuery}
          placeholder="Search customers by name, email or order…"
        />
      </div>
      {shown.length === 0 ? (
        <div className={`${dashboardCardClass} mt-3 px-6 py-14 text-center`}>
          <p className="text-sm font-medium">
            {search.pending
              ? "Searching…"
              : search.query
                ? "No customers match your search"
                : "No customers in this period"}
          </p>
          <p className="mt-1 text-sm text-muted">
            Customer profiles appear automatically after the first purchase.
          </p>
        </div>
      ) : (
        <DataTableFrame table={table} total={total} className="mt-3">
          <table className="text-left text-sm" style={table.tableStyle}>
          <DataTableColgroup table={table} />
          <thead>
            <tr className="border-b border-border text-sm text-muted">
              {table.visibleColumns.map((column) => (
                <DataTableHeadCell
                  key={column.id}
                  table={table}
                  column={column}
                />
              ))}
              <DataTableSettingsHeadCell table={table} />
            </tr>
          </thead>
            <tbody>
              {shown.map((customer) => (
                <tr
                  key={customer.email}
                  onClick={() => setSelectedCustomer(customer)}
                  className="group/row cursor-pointer border-b border-border transition last:border-0 hover:bg-[#fafafd]"
                >
                  {table.isVisible("firstSeen") && (
                  <td className="truncate px-4 py-3 tabular-nums text-muted">
                    {formatCustomerDate(customer.firstSeen, timeZone)}
                  </td>
                  )}
                  {table.isVisible("name") && (
                  <td className="overflow-hidden px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <CustomerAvatar
                        name={customer.name}
                        email={customer.email}
                        avatarUrl={customer.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{customer.name}</p>
                        <p className="truncate text-xs text-muted">
                          {customer.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  )}
                  {table.isVisible("source") && (
                  <td className="truncate px-4 py-3" title={customer.source}>
                    {customer.source ?? "—"}
                  </td>
                  )}
                  {table.isVisible("city") && (
                  <td className="truncate px-4 py-3" title={customer.city}>
                    {customer.city ?? "—"}
                  </td>
                  )}
                  {table.isVisible("country") && (
                  <td className="truncate px-4 py-3" title={customer.country}>
                    {customer.country ?? "—"}
                  </td>
                  )}
                  {table.isVisible("status") && (
                  <td className="px-4 py-3">
                    <span
                      className={`${badgeBaseClass} ${
                        customer.emailStatus === "subscribed"
                          ? badgeVariantClasses.success
                          : badgeVariantClasses.muted
                      }`}
                    >
                      {customer.emailStatus}
                    </span>
                  </td>
                  )}
                  {table.isVisible("subscriptions") && (
                  <td className="truncate px-4 py-3 tabular-nums">
                    {customer.subscriptionsCount.toLocaleString()}
                  </td>
                  )}
                  {table.isVisible("orders") && (
                  <td className="truncate px-4 py-3 tabular-nums">
                    {customer.ordersCount.toLocaleString()}
                  </td>
                  )}
                  {table.isVisible("mrr") && (
                  <td className="truncate px-4 py-3 tabular-nums">
                    {formatMoney(customer.mrr, customer.currency)}
                  </td>
                  )}
                  {table.isVisible("revenue") && (
                  <td className="truncate px-4 py-3 tabular-nums">
                    {formatMoney(customer.revenue, customer.currency)}
                  </td>
                  )}
                  <DataTableSettingsCell>
                    <span
                      className="inline-block"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <CustomerActionsMenu
                        customer={customer}
                        onView={() => setSelectedCustomer(customer)}
                      />
                    </span>
                  </DataTableSettingsCell>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableFrame>
      )}

      {selectedCustomer && (
        <CustomerDetailsDrawer
          customer={selectedCustomer}
          onClose={() => {
            setSelectedCustomer(undefined);
            if (openCustomer) {
              window.history.replaceState(null, "", "/dashboard/customers");
            }
          }}
        />
      )}
    </>
  );
}
