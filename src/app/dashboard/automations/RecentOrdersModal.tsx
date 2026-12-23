"use client";

import { useEffect, useState } from "react";
import type {
  RecentOrderJourney,
  SendRecentOrderRemindersResult,
} from "@/app/api/settings/automations/recent-orders/route.types";
import {
  formatOrderListDate,
  getOrderStatusBadgeVariant,
} from "@/app/dashboard/orders/orders.utils";
import { DashboardModal } from "@/components/dashboard/DashboardModal";
import { useTimeZone } from "@/components/dashboard/TimeZoneProvider";
import { Alert, Button, Select } from "@/components/ui";
import { badgeBaseClass, badgeVariantClasses } from "@/components/ui.styles";
import { formatMoney } from "@/lib/format";
import type { RecentOrdersModalProps } from "./RecentOrdersModal.types";

const endpoint = "/api/settings/automations/recent-orders";
const checkboxClass = "h-4 w-4 accent-[#d8ad00]";

export function RecentOrdersModal({ onClose }: RecentOrdersModalProps) {
  const timeZone = useTimeZone();
  const [journeys, setJourneys] = useState<RecentOrderJourney[] | null>(null);
  const [filter, setFilter] = useState("incomplete");
  const [selected, setSelected] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SendRecentOrderRemindersResult>();

  useEffect(() => {
    void fetch(endpoint).then(async (response) => {
      const data = (await response.json()) as {
        journeys?: RecentOrderJourney[];
        error?: string;
      };
      if (!response.ok) setError(data.error || "Could not load orders");
      setJourneys(data.journeys ?? []);
    });
  }, []);

  const rows = (journeys ?? []).filter(
    (journey) => filter === "all" || journey.incomplete,
  );
  const selectable = rows.filter((journey) => journey.incomplete).slice(0, 100);
  const allSelected =
    selectable.length > 0 &&
    selectable.every((journey) => selected.includes(journey.id));

  async function send() {
    setSending(true);
    setError("");
    setResult(undefined);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderIds: selected }),
    });
    const data = (await response.json()) as SendRecentOrderRemindersResult & {
      error?: string;
    };
    setSending(false);
    if (!response.ok) {
      setError(data.error || "Could not send emails");
      return;
    }
    setResult(data);
    setSelected([]);
  }

  return (
    <DashboardModal
      title="Send abandon email"
      onClose={onClose}
      headerAction={
        <Select
          className="w-40"
          ariaLabel="Filter orders"
          value={filter}
          onValueChange={(value) => {
            setFilter(value);
            setSelected([]);
          }}
          options={[
            { value: "incomplete", label: "Incomplete" },
            { value: "all", label: "All orders" },
          ]}
        />
      }
    >
      <div className="max-h-[50vh] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-white text-muted">
            <tr className="border-b border-border">
              <th className="w-8 py-2">
                <input
                  type="checkbox"
                  className={checkboxClass}
                  aria-label="Select all"
                  checked={allSelected}
                  disabled={selectable.length === 0}
                  onChange={() =>
                    setSelected(
                      allSelected ? [] : selectable.map(({ id }) => id),
                    )
                  }
                />
              </th>
              <th className="px-2 py-2 font-medium">Date</th>
              <th className="px-2 py-2 font-medium">Status</th>
              <th className="px-2 py-2 font-medium">Customer</th>
              <th className="px-2 py-2 font-medium">Product</th>
              <th className="px-2 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((journey) => (
              <tr key={journey.id} className="border-b border-border">
                <td className="py-2">
                  <input
                    type="checkbox"
                    className={checkboxClass}
                    aria-label={`Select ${journey.customerEmail}, ${journey.productName}`}
                    checked={selected.includes(journey.id)}
                    disabled={!journey.incomplete}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? [...selected, journey.id]
                          : selected.filter((id) => id !== journey.id),
                      )
                    }
                  />
                </td>
                <td className="whitespace-nowrap px-2 py-2 text-muted">
                  {formatOrderListDate(journey.createdAt, timeZone)}
                </td>
                <td className="px-2 py-2">
                  <span
                    className={`${badgeBaseClass} capitalize ${badgeVariantClasses[getOrderStatusBadgeVariant(journey.status)]}`}
                  >
                    {journey.status}
                  </span>
                </td>
                <td
                  className="max-w-40 truncate px-2 py-2"
                  title={journey.customerEmail}
                >
                  {journey.customerEmail}
                </td>
                <td
                  className="max-w-32 truncate px-2 py-2"
                  title={journey.productName}
                >
                  {journey.productName}
                </td>
                <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">
                  {formatMoney(journey.amount, journey.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="py-8 text-center text-sm text-muted">
            {journeys ? "No orders found." : "Loading…"}
          </p>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {error && <Alert>{error}</Alert>}
        {result && (
          <Alert variant={result.failed ? "error" : "success"}>
            {result.sent} sent
            {result.failed ? `, ${result.failed} failed` : ""}
          </Alert>
        )}
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted">{selected.length} selected</span>
          <Button
            type="button"
            onClick={send}
            disabled={sending || selected.length === 0}
          >
            {sending ? "Sending…" : "Send"}
          </Button>
        </div>
      </div>
    </DashboardModal>
  );
}
