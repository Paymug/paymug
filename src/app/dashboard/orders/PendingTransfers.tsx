"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button } from "@/components/ui";
import { formatMoney } from "@/lib/format";
import type { DashboardOrderTimelineEntry } from "./OrdersWorkspace.types";

export function PendingTransfers({
  entries,
}: {
  entries: DashboardOrderTimelineEntry[];
}) {
  const router = useRouter();
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function markPaid(entry: DashboardOrderTimelineEntry) {
    const amount = formatMoney(entry.amount, entry.currency);
    if (
      !window.confirm(
        `Mark ${entry.transferReference} (${amount}) as paid? The buyer gets the purchase right away.`
      )
    ) {
      return;
    }
    setSavingId(entry.id);
    setError(null);
    try {
      const response = await fetch(
        `/api/orders/${encodeURIComponent(entry.id)}/mark-paid`,
        { method: "POST" }
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error || "Could not mark as paid");
      }
      router.refresh();
    } catch (markError) {
      setError(
        markError instanceof Error
          ? markError.message
          : "Could not mark as paid"
      );
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-[#e8e8ee] px-4 py-3">
      <h3 className="text-sm font-semibold">Waiting for transfer</h3>
      {entries.map((entry) => (
        <div key={entry.id} className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm">
              {formatMoney(entry.amount, entry.currency)} ·{" "}
              <code>{entry.transferReference}</code>
            </p>
            <Button
              type="button"
              disabled={savingId !== null}
              onClick={() => void markPaid(entry)}
            >
              {savingId === entry.id ? "Saving…" : "Mark as paid"}
            </Button>
          </div>
          {entry.paymentFailureDetails && (
            <p className="text-xs text-red-600">{entry.paymentFailureDetails}</p>
          )}
        </div>
      ))}
      {error && <Alert>{error}</Alert>}
      <p className="text-xs text-[#8b8ba3]">
        Check that the money is in your account before marking it paid.
      </p>
    </section>
  );
}
