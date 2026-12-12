"use client";
import { DataTableFrame } from "@/components/dashboard/data-table/DataTableParts";
import { useDataTable } from "@/components/dashboard/data-table/use-data-table";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MoreHorizontalIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatMoney } from "@/lib/format";
import type { DiscountsTableProps } from "./DiscountsTable.types";
import {
  filterDiscounts,
  getDiscountAmountLabel,
  getDiscountStatus,
  getDiscountStatusLabel,
} from "./discounts-table.utils";
import type { DiscountStatusFilter } from "./DiscountsTable.types";

const statusFilters: Array<{ value: DiscountStatusFilter; label: string }> = [
  { value: "all", label: "All discounts" },
  { value: "active", label: "Active" },
  { value: "scheduled", label: "Scheduled" },
  { value: "expired", label: "Expired" },
  { value: "disabled", label: "Disabled" },
];

const statusClasses = {
  active: "bg-[#eaf7ee] text-[#2f7d46]",
  scheduled: "bg-[#eef1fb] text-[#4a5bb3]",
  expired: "bg-[#f4f4f6] text-[#696978]",
  disabled: "bg-[#f4f4f6] text-[#696978]",
} as const;

const menuItemClass =
  "flex w-full cursor-pointer items-center px-4 py-2.5 text-left text-sm font-medium text-foreground transition hover:bg-[#f7f7f8] disabled:cursor-not-allowed disabled:opacity-50";

function RowMenu({
  label,
  disabled,
  isDisabledDiscount,
  onEdit,
  onToggle,
  onDuplicate,
  onDelete,
}: {
  label: string;
  disabled: boolean;
  isDisabledDiscount: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number }>();

  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(undefined);
    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        close();
      }
    };
    document.addEventListener("pointerdown", closeOnOutside);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [position]);

  function run(action: () => void) {
    setPosition(undefined);
    action();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(position)}
        onClick={(event) => {
          event.stopPropagation();
          if (position) return setPosition(undefined);
          const rect = triggerRef.current?.getBoundingClientRect();
          if (!rect) return;
          setPosition({
            left: Math.max(8, rect.right - 176),
            top: rect.bottom + 4,
          });
        }}
        className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#77778e] transition hover:bg-[#f7f7f8] hover:text-foreground"
      >
        <HugeiconsIcon icon={MoreHorizontalIcon} size={20} aria-hidden strokeWidth={2} />
      </button>
      {position &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${label}`}
            style={{ left: position.left, top: position.top }}
            onClick={(event) => event.stopPropagation()}
            className="fixed z-80 w-44 rounded-xl border border-[#d7e0ea] bg-white py-2 shadow-[0_20px_45px_rgba(28,39,55,0.18)]"
          >
            <button type="button" role="menuitem" className={menuItemClass} onClick={() => run(onEdit)}>
              Edit
            </button>
            <button type="button" role="menuitem" disabled={disabled} className={menuItemClass} onClick={() => run(onToggle)}>
              {isDisabledDiscount ? "Enable" : "Disable"}
            </button>
            <button type="button" role="menuitem" disabled={disabled} className={menuItemClass} onClick={() => run(onDuplicate)}>
              Duplicate
            </button>
            <button type="button" role="menuitem" className={`${menuItemClass} !text-danger`} onClick={() => run(onDelete)}>
              Delete
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}

const noColumns: never[] = [];

export function DiscountsTable({
  records,
  busy,
  onEdit,
  onToggleStatus,
  onDuplicate,
  onDelete,
}: DiscountsTableProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<DiscountStatusFilter>("all");
  const visible = useMemo(
    () => filterDiscounts(records, query, status),
    [records, query, status],
  );
  const table = useDataTable("discounts", noColumns);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <label className="flex min-w-48 flex-1 items-center gap-2 text-sm text-muted">
          <HugeiconsIcon icon={Search01Icon} size={16} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              table.setPage(0);
            }}
            placeholder="Search discounts by name or code…"
            aria-label="Search discounts"
            className="w-full bg-transparent text-foreground outline-none placeholder:text-muted"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          Status:
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as DiscountStatusFilter);
              table.setPage(0);
            }}
            aria-label="Filter by status"
            className="cursor-pointer rounded-lg bg-transparent py-1 font-medium text-foreground outline-none"
          >
            {statusFilters.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <DataTableFrame bare table={table} total={visible.length}>
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Products</th>
              <th className="px-4 py-3 font-medium">Amount</th>
              <th className="px-4 py-3 text-right font-medium">Redemptions</th>
              <th className="w-14 px-4 py-3" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted">
                  No discounts match your search.
                </td>
              </tr>
            )}
            {table.pageRows(visible).map((record) => {
              const state = getDiscountStatus(record);
              const name = record.subtitle || record.title;
              const amount = getDiscountAmountLabel(record, formatMoney);
              return (
                <tr
                  key={record.id}
                  tabIndex={0}
                  onClick={() => onEdit(record)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onEdit(record);
                    }
                  }}
                  className="cursor-pointer border-b border-border transition last:border-0 hover:bg-[#fafafd]"
                >
                  <td className="max-w-56 truncate px-4 py-3">{name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-[#f4f4f6] px-2.5 py-1.5 font-mono text-xs font-semibold tracking-wider">
                      {record.title}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-md px-2.5 py-1.5 text-xs font-medium ${statusClasses[state]}`}
                    >
                      {getDiscountStatusLabel(state)}
                    </span>
                  </td>
                  <td className="max-w-56 truncate px-4 py-3">
                    {String(
                      record.data.productNames ||
                        record.data.productName ||
                        "All products",
                    )}
                  </td>
                  <td className="px-4 py-3">{amount}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {Number(record.data.usageCount || 0)}
                    {Number(record.data.usageLimit || 0) > 0 && (
                      <span className="text-muted">
                        {" "}
                        / {Number(record.data.usageLimit)}
                      </span>
                    )}
                  </td>
                  <td
                    className="px-4 py-3 text-right"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <RowMenu
                      label={name}
                      disabled={busy}
                      isDisabledDiscount={record.status === "disabled"}
                      onEdit={() => onEdit(record)}
                      onToggle={() => onToggleStatus(record)}
                      onDuplicate={() => onDuplicate(record)}
                      onDelete={() => onDelete(record)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </DataTableFrame>
    </div>
  );
}
