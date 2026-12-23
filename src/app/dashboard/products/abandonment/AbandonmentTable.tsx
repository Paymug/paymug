"use client";

import { useState } from "react";
import type { SendAbandonmentRemindersResult } from "@/app/api/settings/automations/abandonment-responses/route.types";
import { PagedDataTable } from "@/components/dashboard/data-table/DataTableParts";
import { useTableSearch } from "@/components/dashboard/data-table/use-table-search";
import { dashboardPrimaryButtonClass } from "@/components/dashboard/dashboard.styles";
import { TableSearch } from "@/components/dashboard/TableSearch";
import { Alert } from "@/components/ui";
import { badgeBaseClass, badgeVariantClasses } from "@/components/ui.styles";
import { abandonmentSearchFields } from "../../table-search.utils";
import type { AbandonmentTableProps } from "./AbandonmentTable.types";

const checkboxClass = "h-4 w-4 accent-[#d8ad00]";

export function AbandonmentTable({ rows, page, total }: AbandonmentTableProps) {
  const [checked, setChecked] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SendAbandonmentRemindersResult>();
  const search = useTableSearch();
  const shown = search.filter(rows, abandonmentSearchFields);
  // Only answers with an email and a product can be reminded.
  const selectable = shown
    .filter((row) => row.email && row.productName)
    .map((row) => row.id);
  // Rows no longer on screen do not stay selected.
  const selected = checked.filter((id) => selectable.includes(id));
  const allSelected =
    selectable.length > 0 && selected.length === selectable.length;

  async function send() {
    if (!window.confirm(`Send a reminder email to ${selected.length} selected?`))
      return;
    setSending(true);
    setError("");
    setResult(undefined);
    try {
      const response = await fetch(
        "/api/settings/automations/abandonment-responses",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ responseIds: selected }),
        },
      );
      const data = (await response.json()) as SendAbandonmentRemindersResult & {
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "Could not send emails");
      setResult(data);
      setChecked([]);
    } catch (sendError) {
      setError(
        sendError instanceof Error ? sendError.message : "Could not send emails",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-6 space-y-3">
      {error && <Alert>{error}</Alert>}
      {result && (
        <Alert variant={result.failed ? "error" : "success"}>
          {result.sent} sent
          {result.skipped ? `, ${result.skipped} already bought` : ""}
          {result.failed ? `, ${result.failed} failed` : ""}
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TableSearch
          value={search.query}
          onChange={search.setQuery}
          placeholder="Search by email, product or answer…"
        />
        {selected.length > 0 && (
          <button
            type="button"
            className={dashboardPrimaryButtonClass}
            onClick={() => void send()}
            disabled={sending}
          >
            {sending
              ? "Sending…"
              : `Send reminder email (${selected.length})`}
          </button>
        )}
      </div>
      <PagedDataTable
        tableId="abandonment"
        tableClassName="w-full min-w-[760px] text-left text-sm"
        head={
          <thead>
            <tr className="border-b border-border text-sm text-muted">
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  className={checkboxClass}
                  aria-label="Select all"
                  checked={allSelected}
                  disabled={selectable.length === 0}
                  onChange={() => setChecked(allSelected ? [] : selectable)}
                />
              </th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Answer</th>
              <th className="px-4 py-3 font-medium">Updates</th>
            </tr>
          </thead>
        }
        page={page}
        total={total}
        rows={shown.map((row) => (
          <tr
            key={row.id}
            className="border-b border-border last:border-0 align-top"
          >
            <td className="px-4 py-3">
              <input
                type="checkbox"
                className={checkboxClass}
                aria-label={`Select ${row.email ?? "response without email"}`}
                checked={selected.includes(row.id)}
                disabled={!selectable.includes(row.id)}
                onChange={(event) =>
                  setChecked(
                    event.target.checked
                      ? [...selected, row.id]
                      : selected.filter((id) => id !== row.id),
                  )
                }
              />
            </td>
            <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">
              {row.date}
            </td>
            <td className="px-4 py-3">{row.productName || "—"}</td>
            <td className="px-4 py-3">
              {row.email || <span className="text-muted">Not provided</span>}
            </td>
            <td className="max-w-md px-4 py-3">
              {row.answer || <span className="text-muted">No answer</span>}
            </td>
            <td className="px-4 py-3">
              <span
                className={`${badgeBaseClass} ${
                  row.marketingOptIn
                    ? badgeVariantClasses.success
                    : badgeVariantClasses.muted
                }`}
              >
                {row.marketingOptIn ? "Opted in" : "No"}
              </span>
            </td>
          </tr>
        ))}
      />
      {shown.length === 0 && (
        <p className="py-8 text-center text-sm text-muted">
          {search.pending ? "Searching…" : "No responses match your search."}
        </p>
      )}
    </div>
  );
}
