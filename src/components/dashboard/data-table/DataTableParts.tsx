"use client";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { DataTableColumn } from "./data-table.types";
import {
  dataTablePageSizes,
  useDataTable,
  type DataTableState,
} from "./use-data-table";
import { dashboardCardClass } from "../dashboard.styles";
import { Skeleton } from "@/components/Skeleton";

const stickyCellClass =
  "sticky right-0 z-10 bg-white group-hover/row:bg-[#fafafd]";

/** Keeps every header cell pinned to the top of the scrolling table. */
const stickyHeadClass =
  "[&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-20 [&_thead_th]:bg-white [&_thead_th]:shadow-[inset_0_-1px_0_#e8e8ee]";

const noColumns: DataTableColumn[] = [];

/**
 * Card around a data table: the header row stays at the top while the rows
 * scroll, and the pager stays at the bottom. Use `bare` inside an existing card.
 */
export function DataTableFrame({
  table,
  total,
  className = "",
  bare = false,
  loading = false,
  children,
}: {
  table: DataTableState;
  total: number;
  className?: string;
  bare?: boolean;
  loading?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`${bare ? "" : dashboardCardClass} ${className}`}>
      <div
        className={`max-h-[calc(100dvh-11rem)] overflow-auto ${bare ? "" : "rounded-t-xl"} ${stickyHeadClass}`}
      >
        {children}
      </div>
      <DataTablePager table={table} total={total} loading={loading} />
    </div>
  );
}

/** Paged table for server pages, which pass their rows already rendered. */
export function PagedDataTable({
  tableId,
  head,
  rows,
  tableClassName,
  className,
}: {
  tableId: string;
  head: React.ReactNode;
  rows: React.ReactNode[];
  tableClassName: string;
  className?: string;
}) {
  const table = useDataTable(tableId, noColumns);
  return (
    <DataTableFrame table={table} total={rows.length} className={className}>
      <table className={tableClassName}>
        {head}
        <tbody>{table.pageRows(rows)}</tbody>
      </table>
    </DataTableFrame>
  );
}

export function DataTablePager({
  table,
  total,
  loading = false,
}: {
  table: DataTableState;
  total: number;
  loading?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const page = table.getPage(total);
  const start = total === 0 ? 0 : page * table.pageSize + 1;
  const end = Math.min(total, (page + 1) * table.pageSize);
  const hasPrevious = page > 0;
  const hasNext = end < total;

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const arrowClass =
    "inline-grid h-8 w-8 place-items-center rounded-lg text-[#8b8ba3] transition hover:bg-[#f4f4f8] hover:text-[#2a2a33] disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="sticky bottom-0 z-30 flex items-center justify-end gap-1 rounded-b-xl border-t border-[#e8e8ee] bg-white px-3 py-1.5 text-sm text-[#85859d]">
      <span className="mr-2 tabular-nums">
        {loading ? (
          <Skeleton className="h-3.5 w-24" />
        ) : (
          <>
            {start.toLocaleString()} - {end.toLocaleString()} of{" "}
            {total.toLocaleString()}
          </>
        )}
      </span>
      <button
        type="button"
        onClick={() => table.setPage(page - 1)}
        disabled={!hasPrevious}
        aria-label="Previous page"
        className={arrowClass}
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} size={18} aria-hidden strokeWidth={2} />
      </button>
      <button
        type="button"
        onClick={() => table.setPage(page + 1)}
        disabled={!hasNext}
        aria-label="Next page"
        className={arrowClass}
      >
        <HugeiconsIcon icon={ArrowRight01Icon} size={18} aria-hidden strokeWidth={2} />
      </button>
      <span aria-hidden className="mx-1.5 h-5 w-px bg-[#e8e8ee]" />
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-label="Rows per page"
          aria-haspopup="menu"
          aria-expanded={open}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2 tabular-nums transition hover:bg-[#f4f4f8] hover:text-[#2a2a33]"
        >
          {table.pageSize}
          <HugeiconsIcon icon={ArrowDown01Icon} size={13} aria-hidden strokeWidth={2} />
        </button>
        {open && (
          <div
            role="menu"
            className="absolute bottom-full right-0 z-40 mb-1.5 w-28 rounded-xl border border-[#e8e8ee] bg-white p-1.5 text-[#2a2a33] shadow-[0_18px_45px_rgb(42_38_63/16%)]"
          >
            <p className="px-2.5 py-1 text-xs font-medium text-[#85859d]">
              Per page
            </p>
            {dataTablePageSizes.map((size) => (
              <button
                key={size}
                type="button"
                role="menuitemradio"
                aria-checked={size === table.pageSize}
                onClick={() => {
                  table.setPageSize(size);
                  setOpen(false);
                }}
                className={`block w-full rounded-lg px-2.5 py-1.5 text-left tabular-nums hover:bg-[#f4f4f8] ${
                  size === table.pageSize ? "font-semibold" : ""
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function DataTableColgroup({ table }: { table: DataTableState }) {
  return (
    <colgroup>
      {table.leadingWidth > 0 && (
        <col style={{ width: table.leadingWidth }} />
      )}
      {table.visibleColumns.map((column) => (
        <col key={column.id} style={{ width: table.getWidth(column) }} />
      ))}
      <col />
    </colgroup>
  );
}

export function DataTableHeadCell({
  table,
  column,
}: {
  table: DataTableState;
  column: DataTableColumn;
}) {
  function startResize(event: React.PointerEvent<HTMLSpanElement>) {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = table.getWidth(column);
    const minWidth = column.minWidth ?? 60;
    const move = (moveEvent: PointerEvent) => {
      table.previewWidth(
        column.id,
        Math.max(minWidth, Math.round(startWidth + moveEvent.clientX - startX)),
      );
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      table.commitWidths();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  }

  return (
    <th
      className={`sticky top-0 truncate px-4 py-3 font-medium ${
        column.align === "right" ? "text-right" : ""
      }`}
    >
      {column.label}
      <span
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${column.label} column`}
        onPointerDown={startResize}
        onClick={(event) => event.stopPropagation()}
        className="absolute right-0 top-0 z-10 h-full w-2 cursor-col-resize touch-none select-none after:absolute after:right-0 after:top-2 after:h-[calc(100%-1rem)] after:w-px after:bg-transparent hover:after:bg-border"
      />
    </th>
  );
}

export function DataTableSettingsHeadCell({
  table,
}: {
  table: DataTableState;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, right: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      const target = event.target as Node;
      if (
        menuRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const closeOnScroll = () => setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnScroll);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnScroll);
    };
  }, [open]);

  function toggle() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      setPosition({
        top: rect.bottom + 6,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    }
    setOpen((current) => !current);
  }

  const onlyOneVisible = table.visibleColumns.length <= 1;

  return (
    <th
      className={`${stickyCellClass} top-0 !z-30 px-2 py-2 text-right font-medium`}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label="Choose visible columns"
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-grid h-8 w-8 place-items-center rounded-lg text-[#8b8ba3] transition hover:bg-[#f4f4f8] hover:text-[#2a2a33]"
      >
        <HugeiconsIcon icon={MoreHorizontalIcon} size={20} aria-hidden strokeWidth={2} />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: position.top, right: position.right }}
            className="fixed z-[70] w-56 rounded-xl border border-[#e8e8ee] bg-white p-1.5 text-left text-sm font-normal text-[#2a2a33] shadow-[0_18px_45px_rgb(42_38_63/16%)]"
          >
            <p className="px-2.5 py-1.5 text-xs font-medium text-[#85859d]">
              Columns
            </p>
            {table.columns.map((column) => {
              const checked = table.isVisible(column.id);
              return (
                <label
                  key={column.id}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-[#f4f4f8]"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#d8ad00]"
                    checked={checked}
                    disabled={checked && onlyOneVisible}
                    onChange={() => table.toggleColumn(column.id)}
                  />
                  {column.label}
                </label>
              );
            })}
            <button
              type="button"
              onClick={table.resetColumns}
              className="mt-1 w-full rounded-lg border-t border-[#e8e8ee] px-2.5 py-2 text-left text-[#85859d] hover:bg-[#f4f4f8]"
            >
              Reset columns
            </button>
          </div>,
          document.body,
        )}
    </th>
  );
}

export function DataTableSettingsCell({
  children,
}: {
  children?: React.ReactNode;
}) {
  return (
    <td className={`${stickyCellClass} px-2 py-3 text-right`}>{children}</td>
  );
}
