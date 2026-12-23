"use client";
import { TableSearch } from "@/components/dashboard/TableSearch";
import { useTableSearch } from "@/components/dashboard/data-table/use-table-search";
import { licenseSearchFields } from "../table-search.utils";

import { licenseColumns } from "@/components/dashboard/data-table/columns";
import {
  DataTableColgroup,
  DataTableFrame,
  DataTableHeadCell,
  DataTableSettingsCell,
  DataTableSettingsHeadCell,
} from "@/components/dashboard/data-table/DataTableParts";
import { useDataTable } from "@/components/dashboard/data-table/use-data-table";
import { useUrlPaging } from "@/components/dashboard/data-table/use-url-paging";
import { useEffect, useState } from "react";
import { CustomerAvatar } from "@/components/CustomerAvatar";
import { dashboardCardClass } from "@/components/dashboard/dashboard.styles";
import {
  badgeBaseClass,
  badgeVariantClasses,
} from "@/components/ui.styles";
import { useTimeZone } from "@/components/dashboard/TimeZoneProvider";
import { formatCustomerDate } from "../customers/customers.utils";
import { LicenseDetailsDrawer } from "./LicenseDetailsDrawer";
import type { LicenseRow, LicensesWorkspaceProps } from "./licenses.types";

function statusVariant(
  status: string,
): keyof typeof badgeVariantClasses {
  if (status === "active") return "success";
  if (status === "revoked") return "danger";
  return "muted";
}

export function LicensesWorkspace({
  licenses,
  page,
  total,
}: LicensesWorkspaceProps) {
  const timeZone = useTimeZone();
  const [rows, setRows] = useState(licenses);
  const [selected, setSelected] = useState<LicenseRow>();
  const server = useUrlPaging(page);
  const table = useDataTable("licenses", licenseColumns, { server });
  useEffect(() => setRows(licenses), [licenses]);

  function updateRow(updated: LicenseRow) {
    setRows((current) =>
      current.map((row) => (row.id === updated.id ? updated : row)),
    );
  }

  const search = useTableSearch();
  const shown = search.filter(rows, licenseSearchFields);

  return (
    <>
      <div className="mt-8 flex">
        <TableSearch
          value={search.query}
          onChange={search.setQuery}
          placeholder="Search licenses by key, product, name or email…"
        />
      </div>
      {shown.length === 0 ? (
        <div className={`${dashboardCardClass} mt-3 px-6 py-14 text-center`}>
          <p className="text-sm font-medium">
            {search.pending
              ? "Searching…"
              : search.query
                ? "No licenses match your search"
                : "No licenses in this period"}
          </p>
          <p className="mt-1 text-sm text-muted">
            License keys are created automatically when a licensed product is
            purchased.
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
              {shown.map((license) => (
                <tr
                  key={license.id}
                  onClick={() => setSelected(license)}
                  className="group/row cursor-pointer border-b border-border transition last:border-0 hover:bg-[#fafafd]"
                >
                  {table.isVisible("license") && (
                    <td
                      className="truncate px-4 py-3 font-mono text-xs"
                      title={license.maskedKey}
                    >
                      {license.maskedKey}
                    </td>
                  )}
                  {table.isVisible("status") && (
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`${badgeBaseClass} whitespace-nowrap capitalize ${
                          badgeVariantClasses[statusVariant(license.status)]
                        }`}
                      >
                        {license.status} ({license.activeSeats}/
                        {license.seatLimit ?? "∞"})
                      </span>
                    </td>
                  )}
                  {table.isVisible("expiry") && (
                    <td className="truncate px-4 py-3 tabular-nums">
                      {license.expiry
                        ? formatCustomerDate(license.expiry, timeZone)
                        : "Never"}
                    </td>
                  )}
                  {table.isVisible("customer") && (
                    <td className="overflow-hidden px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <CustomerAvatar
                          name={license.customerName}
                          email={license.customerEmail}
                          avatarUrl={license.customerAvatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {license.customerName}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {license.customerEmail}
                          </p>
                        </div>
                      </div>
                    </td>
                  )}
                  {table.isVisible("product") && (
                    <td className="truncate px-4 py-3" title={license.product}>
                      {license.product}
                    </td>
                  )}
                  {table.isVisible("firstSeen") && (
                    <td className="truncate px-4 py-3 tabular-nums text-muted">
                      {license.firstSeenAt
                        ? formatCustomerDate(license.firstSeenAt, timeZone)
                        : "—"}
                    </td>
                  )}
                  {table.isVisible("lastActive") && (
                    <td className="truncate px-4 py-3 tabular-nums text-muted">
                      {license.lastActiveAt
                        ? formatCustomerDate(license.lastActiveAt, timeZone)
                        : "—"}
                    </td>
                  )}
                  <DataTableSettingsCell />
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableFrame>
      )}

      {selected && (
        <LicenseDetailsDrawer
          license={selected}
          onClose={() => setSelected(undefined)}
          onUpdated={(updated) => {
            updateRow(updated);
            setSelected(updated);
          }}
        />
      )}
    </>
  );
}
