"use client";
import { TableSearch } from "@/components/dashboard/TableSearch";
import { useTableSearch } from "@/components/dashboard/data-table/use-table-search";
import { reportSearchFields } from "../table-search.utils";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTableFrame } from "@/components/dashboard/data-table/DataTableParts";
import { useDataTable } from "@/components/dashboard/data-table/use-data-table";
import { useUrlPaging } from "@/components/dashboard/data-table/use-url-paging";
import { DashboardModal } from "@/components/dashboard/DashboardModal";
import { useTimeZone } from "@/components/dashboard/TimeZoneProvider";
import { Alert, Button, EmptyState } from "@/components/ui";
import { badgeBaseClass, badgeVariantClasses } from "@/components/ui.styles";
import type { PaymentReport } from "@/lib/payment-issue-reports";
import { formatOrderListDate } from "../orders/orders.utils";

const noColumns: never[] = [];

export function ReportsWorkspace({
  reports,
  page,
  total,
}: {
  reports: PaymentReport[];
  page: number;
  total: number;
}) {
  const server = useUrlPaging(page);
  const table = useDataTable("payment-reports", noColumns, { server });
  const timeZone = useTimeZone();
  const [open, setOpen] = useState<PaymentReport>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const router = useRouter();

  async function change(report: PaymentReport, remove: boolean) {
    if (remove && !window.confirm("Delete this report? This cannot be undone.")) {
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch(
        `/api/features/payment-reports/${encodeURIComponent(report.id)}`,
        remove
          ? { method: "DELETE" }
          : {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                status: report.status === "open" ? "resolved" : "open",
              }),
            },
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error || "Could not update the report");
      }
      setOpen(undefined);
      router.refresh();
    } catch (changeError) {
      setError(
        changeError instanceof Error ? changeError.message : "Could not update",
      );
    } finally {
      setBusy(false);
    }
  }

  const search = useTableSearch();
  const shown = search.filter(reports, reportSearchFields);
  const searchBox = (
      <div className="mt-8 flex">
        <TableSearch
          value={search.query}
          onChange={search.setQuery}
          placeholder="Search reports by product, email or issue…"
        />
      </div>
  );

  if (shown.length === 0) {
    return (
      <div>
        {searchBox}
        <div className="mt-3" />
        <EmptyState
          title={
            search.pending
              ? "Searching…"
              : search.query
                ? "No reports match your search"
                : "No reports in this period"
          }
          description="When a buyer reports a payment problem at checkout, it shows up here."
        />
      </div>
    );
  }

  return (
    <div>
      {searchBox}
      <DataTableFrame table={table} total={total} className="mt-3">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-[#9a9aaf]">
            <tr className="border-b border-[#ececf1]">
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Buyer</th>
              <th className="px-4 py-3">Issue</th>
              <th className="px-4 py-3">Screenshots</th>
              <th className="px-4 py-3">Reported</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((report) => (
              <tr
                key={report.id}
                onClick={() => setOpen(report)}
                className="cursor-pointer border-b border-[#f0f0f4] last:border-0 hover:bg-[#fafafd]"
              >
                <td className="px-4 py-3 font-medium">{report.productName}</td>
                <td className="px-4 py-3">
                  {report.email || <span className="text-[#9a9aaf]">Not given</span>}
                </td>
                <td className="max-w-xs truncate px-4 py-3">
                  {report.description}
                </td>
                <td className="px-4 py-3">{report.images.length || "—"}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  {formatOrderListDate(report.createdAt, timeZone)}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`${badgeBaseClass} ${badgeVariantClasses[report.status === "resolved" ? "success" : "warning"]}`}
                  >
                    {report.status === "resolved" ? "Resolved" : "Open"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableFrame>
      {open && (
        <DashboardModal
          title="Payment issue"
          onClose={() => {
            setOpen(undefined);
            setError(undefined);
          }}
        >
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-[#9a9aaf]">Product</dt>
              <dd>{open.productName}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-[#9a9aaf]">Buyer</dt>
              <dd>
                {open.email ? (
                  <a className="underline" href={`mailto:${open.email}`}>
                    {open.email}
                  </a>
                ) : (
                  "Not given"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-[#9a9aaf]">Reported</dt>
              <dd>{formatOrderListDate(open.createdAt, timeZone)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-[#9a9aaf]">What they said</dt>
              <dd className="whitespace-pre-wrap">{open.description}</dd>
            </div>
            {open.images.length > 0 && (
              <div>
                <dt className="text-xs uppercase tracking-wide text-[#9a9aaf]">Screenshots</dt>
                <dd className="mt-1 grid grid-cols-2 gap-2">
                  {open.images.map((src) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt="Screenshot from the buyer"
                        className="w-full rounded-lg border border-[#e8e8ee]"
                      />
                    </a>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          {error && (
            <div className="mt-4">
              <Alert>{error}</Alert>
            </div>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="danger"
              disabled={busy}
              onClick={() => void change(open, true)}
            >
              Delete
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => void change(open, false)}
            >
              {open.status === "open" ? "Mark resolved" : "Reopen"}
            </Button>
          </div>
        </DashboardModal>
      )}
    </div>
  );
}
