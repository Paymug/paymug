"use client";
import { TableSearch } from "@/components/dashboard/TableSearch";
import { useTableSearch } from "@/components/dashboard/data-table/use-table-search";
import { invoiceSearchFields } from "../table-search.utils";

import { DataTableFrame } from "@/components/dashboard/data-table/DataTableParts";
import { useDataTable } from "@/components/dashboard/data-table/use-data-table";
import { useUrlPaging } from "@/components/dashboard/data-table/use-url-paging";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { dashboardCardClass } from "@/components/dashboard/dashboard.styles";
import { useTimeZone } from "@/components/dashboard/TimeZoneProvider";
import { Button, EmptyState } from "@/components/ui";
import { badgeBaseClass, badgeVariantClasses } from "@/components/ui.styles";
import { formatMoney } from "@/lib/format";
import { formatOrderListDate } from "../orders/orders.utils";
import type { InvoicesWorkspaceProps } from "./invoices.types";

const noColumns: never[] = [];

export function InvoicesWorkspace({
  invoices,
  page,
  total,
}: InvoicesWorkspaceProps) {
  const server = useUrlPaging(page);
  const table = useDataTable("invoices", noColumns, { server });
  const timeZone = useTimeZone();
  const router = useRouter();
  const create = (
    <Button type="button" onClick={() => router.push("/dashboard/invoices/new")}>
      New invoice
    </Button>
  );

  const search = useTableSearch();
  const shown = search.filter(invoices, invoiceSearchFields);

  return (
    <div>
      <div className="mt-8 flex">
        <TableSearch
          value={search.query}
          onChange={search.setQuery}
          placeholder="Search invoices by number, name or email…"
        />
      </div>
      <div className="mt-3" />
      {shown.length === 0 ? (
        <EmptyState
          title={
            search.pending
              ? "Searching…"
              : search.query
                ? "No invoices match your search"
                : "No invoices in this period"
          }
          description="Create one now and assign a customer whenever you like."
          action={create}
        />
      ) : (
        <>
          <DataTableFrame table={table} total={total}>
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-[#9a9aaf]">
                <tr className="border-b border-[#ececf1]">
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((invoice) => (
                  <tr
                    key={invoice.id}
                    onClick={() => router.push(`/dashboard/invoices/${invoice.id}`)}
                    className="cursor-pointer border-b border-[#f0f0f4] last:border-0 hover:bg-[#fafafd]"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/invoices/${invoice.id}`}
                        className="font-medium"
                      >
                        {invoice.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {invoice.customerName || invoice.customerEmail || (
                        <span className="text-[#9a9aaf]">Not assigned</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {formatOrderListDate(invoice.createdAt, timeZone)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`${badgeBaseClass} ${badgeVariantClasses[invoice.status === "paid" ? "success" : "warning"]}`}
                      >
                        {invoice.status === "paid" ? "Paid" : "Unpaid"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatMoney(invoice.total, invoice.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableFrame>
        </>
      )}
    </div>
  );
}
