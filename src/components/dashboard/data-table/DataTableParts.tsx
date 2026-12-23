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
import { dataTablePageSizes } from "@/lib/table-page.utils";
import { useUrlPaging } from "./use-url-paging";
import {
  useDataTable,
  type DataTableState,
} from "./use-data-table";
import { Skeleton } from "@/components/Skeleton";

const stickyCellClass =
  "sticky right-0 z-10 bg-white group-hover/row:bg-[#fafafd]";

/** Keeps every header cell pinned to the top of the scrolling table. */
const stickyHeadClass =
  "[&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-20 [&_thead_th]:bg-white [&_thead_th]:shadow-[inset_0_-1px_0_#e8e8ee]";

/** No outer border: the first and last columns sit at the edges. */
const edgeClass = "[&_tr>:first-child]:pl-1 [&_tr>:last-child]:pr-1";

/** Pins the last column, which holds the row actions, to the right. */
const stickyActionsClass =
  "[&_thead_th:last-child]:right-0 [&_thead_th:last-child]:!z-30 [&_tbody_td:last-child]:sticky [&_tbody_td:last-child]:right-0 [&_tbody_td:last-child]:z-10 [&_tbody_td:last-child]:bg-white [&_tbody_tr[class*='hover:bg']:hover>td:last-child]:bg-[#fafafd]";

/** Long text is cut off or wrapped, so a table never grows past the page. */
const fitClass =
  "[&_tbody_td:not(:last-child)]:overflow-hidden [&_tbody_td]:text-ellipsis [&_tbody_td]:[overflow-wrap:anywhere]";

const noColumns: DataTableColumn[] = [];

/**
 * Wrapper of a data table: the header row stays at the top while the page
 * scrolls, and the pager stays at the bottom. Set `stickyActions` when the last
 * column holds buttons; tables with managed columns already pin theirs.
 */
export function DataTableFrame({
  table,
  total,
  className = "",
  stickyActions = false,
  loading = false,
  children,
}: {
  table: DataTableState;
  total: number;
  className?: string;
  stickyActions?: boolean;
  loading?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <div
        className={`${fitClass} ${stickyHeadClass} ${edgeClass} ${stickyActions ? stickyActionsClass : ""} ${table.loading ? "opacity-60" : ""}`}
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
  page,
  total,
  tableClassName,
  className,
}: {
  tableId: string;
  head: React.ReactNode;
  /** Only the rows of `page`. */
  rows: React.ReactNode[];
  page: number;
  total: number;
  tableClassName: string;
  className?: string;
}) {
  const server = useUrlPaging(page);
  const table = useDataTable(tableId, noColumns, { server });
  return (
    <DataTableFrame table={table} total={total} className={className}>
      <table className={tableClassName}>
        {head}
        <tbody>{rows}</tbody>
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
    <div className="sticky bottom-0 z-30 flex items-center justify-end gap-1 border-t border-[#e8e8ee] bg-white py-1.5 text-sm text-[#85859d]">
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
        <col key={column.id} style={{ width: table.getShare(column) }} />
      ))}
      <col style={{ width: table.trailingWidth }} />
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
