"use client";

import { Line, Skeleton } from "@/components/Skeleton";
import {
  DataTableColgroup,
  DataTableFrame,
  DataTableHeadCell,
  DataTableSettingsCell,
  DataTableSettingsHeadCell,
} from "./DataTableParts";
import type { DataTableColumn } from "./data-table.types";
import { useDataTable } from "./use-data-table";

/** What a cell will hold, which decides the size of its placeholder. */
export type CellKind =
  | "text"
  | "mono"
  | "two"
  | "avatar"
  | "avatar-two"
  | "badge"
  | "image"
  | "icon"
  | "icons"
  | "box"
  | "empty";

const widths = ["w-24", "w-32", "w-20", "w-28", "w-16"];
const rowCount = 8;
const noColumns: DataTableColumn[] = [];

export function CellSkeleton({
  kind = "text",
  seed = 0,
  right = false,
}: {
  kind?: CellKind;
  seed?: number;
  right?: boolean;
}) {
  const width = widths[seed % widths.length];
  const end = right ? "justify-end" : "";
  if (kind === "empty") return null;
  if (kind === "box") return <Skeleton className="h-4 w-4 rounded" />;
  if (kind === "badge") return <Skeleton className="h-6 w-20 rounded-full" />;
  if (kind === "image") return <Skeleton className="h-11 w-16 rounded-lg" />;
  if (kind === "mono") return <Line size="xs" width={width} className={end} />;
  if (kind === "icon" || kind === "icons") {
    return (
      <div className="flex justify-end gap-1">
        <Skeleton className="h-9 w-9 rounded-lg" />
        {kind === "icons" && <Skeleton className="h-9 w-9 rounded-lg" />}
      </div>
    );
  }
  if (kind === "avatar") {
    return (
      <div className="flex items-center gap-2.5">
        <Skeleton className="h-6 w-6 shrink-0 rounded-full" />
        <Line width={width} />
      </div>
    );
  }
  const two = (
    <div className="min-w-0">
      <Line width={width} />
      <Line size="xs" width="w-36" />
    </div>
  );
  if (kind === "two") return two;
  if (kind === "avatar-two") {
    return (
      <div className="flex items-center gap-2.5">
        <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
        {two}
      </div>
    );
  }
  return <Line width={width} className={end} />;
}

/**
 * Loading view of a table with a columns menu. It reuses the real header, so
 * widths, hidden columns and rows per page are the user's own.
 */
export function ManagedTableSkeleton({
  tableId,
  columns,
  kinds = {},
  leading,
  action = "empty",
  trailingWidth,
  className = "",
}: {
  tableId: string;
  columns: DataTableColumn[];
  kinds?: Record<string, CellKind>;
  /** Fixed first column, such as a product image. */
  leading?: CellKind;
  action?: CellKind;
  trailingWidth?: number;
  className?: string;
}) {
  const table = useDataTable(tableId, columns, {
    leadingWidth: leading ? 80 : 0,
    trailingWidth,
  });
  return (
    <div aria-busy="true">
      <DataTableFrame table={table} total={0} loading className={className}>
        <table className="text-left text-sm" style={table.tableStyle}>
          <DataTableColgroup table={table} />
          <thead>
            <tr className="border-b border-border text-sm text-muted">
              {leading && <th className="w-20 px-4 py-3 font-medium" />}
              {table.visibleColumns.map((column) => (
                <DataTableHeadCell key={column.id} table={table} column={column} />
              ))}
              <DataTableSettingsHeadCell table={table} />
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rowCount }, (_, row) => (
              <tr key={row} className="border-b border-border last:border-0">
                {leading && (
                  <td className="px-4 py-3">
                    <CellSkeleton kind={leading} />
                  </td>
                )}
                {table.visibleColumns.map((column, index) => (
                  <td key={column.id} className="overflow-hidden px-4 py-3">
                    <CellSkeleton
                      kind={kinds[column.id]}
                      seed={row + index}
                      right={column.align === "right"}
                    />
                  </td>
                ))}
                <DataTableSettingsCell>
                  <CellSkeleton kind={action} />
                </DataTableSettingsCell>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableFrame>
    </div>
  );
}

export interface SkeletonColumn {
  label?: string;
  kind?: CellKind;
  /** Classes of the real header and body cells. */
  head?: string;
  cell?: string;
}

/** Loading view of a plain table, with the same classes as the real one. */
export function TableSkeleton({
  tableId,
  columns,
  tableClassName = "w-full text-left text-sm",
  headClassName = "",
  headRowClassName = "border-b border-border text-muted",
  headCellClassName = "px-4 py-3 font-medium",
  cellClassName = "px-4 py-3",
  minWidth,
  rows = rowCount,
  stickyActions = false,
  local = false,
  className = "",
}: {
  tableId: string;
  columns: SkeletonColumn[];
  tableClassName?: string;
  headClassName?: string;
  headRowClassName?: string;
  headCellClassName?: string;
  cellClassName?: string;
  minWidth?: number;
  rows?: number;
  stickyActions?: boolean;
  /** Rows per page is saved in the browser, as on customer pages. */
  local?: boolean;
  className?: string;
}) {
  const table = useDataTable(tableId, noColumns, { local });
  return (
    <div aria-busy="true">
      <DataTableFrame
        table={table}
        total={0}
        loading
        stickyActions={stickyActions}
        className={className}
      >
        <table className={tableClassName} style={{ minWidth }}>
          <thead className={headClassName}>
            <tr className={headRowClassName}>
              {columns.map((column, index) => (
                <th key={index} className={`${headCellClassName} ${column.head ?? ""}`}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, row) => (
              <tr key={row} className="border-b border-border last:border-0">
                {columns.map((column, index) => (
                  <td key={index} className={`${cellClassName} ${column.cell ?? ""}`}>
                    <CellSkeleton
                      kind={column.kind}
                      seed={row + index}
                      right={column.head?.includes("text-right")}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableFrame>
    </div>
  );
}
