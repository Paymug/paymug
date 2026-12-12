"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TablePreference } from "@/lib/table-preferences.types";
import { useInitialTablePreferences } from "./TablePreferencesProvider";
import type { DataTableColumn } from "./data-table.types";

const defaultMinColumnWidth = 60;
// Latest choices per table; the layout's copy is not reloaded between pages.
const changed = new Map<string, TablePreference>();
export const dataTablePageSizes = [10, 25, 50, 100];
const defaultPageSize = 25;

interface DataTableOptions {
  /** Width of a fixed column rendered before the managed columns (px). */
  leadingWidth?: number;
  /** Minimum width of the trailing column holding the columns menu (px). */
  trailingWidth?: number;
  /** Keep settings in this browser, for pages without a merchant session. */
  local?: boolean;
}

export function useDataTable(
  tableId: string,
  columns: DataTableColumn[],
  { leadingWidth = 0, trailingWidth = 48, local = false }: DataTableOptions = {},
) {
  const loaded = useInitialTablePreferences()[tableId];
  const initial = changed.get(tableId) ?? loaded;
  const [hidden, setHidden] = useState<string[]>(initial?.hidden ?? []);
  const [widths, setWidths] = useState<Record<string, number>>(
    initial?.widths ?? {},
  );
  const [pageSize, setPageSizeState] = useState(
    initial?.pageSize ?? defaultPageSize,
  );
  const [page, setPage] = useState(0);
  const latest = useRef<TablePreference>({ hidden, widths, pageSize });

  const persist = useCallback(
    (changes: Partial<TablePreference>) => {
      const next = { ...latest.current, ...changes };
      latest.current = next;
      changed.set(tableId, next);
      if (local) {
        window.localStorage.setItem(`table:${tableId}`, JSON.stringify(next));
        return;
      }
      void fetch("/api/table-preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableId, ...next }),
      }).catch(() => {
        // The in-memory layout still works when saving fails.
      });
    },
    [local, tableId],
  );

  useEffect(() => {
    if (!local) return;
    try {
      const saved = JSON.parse(
        window.localStorage.getItem(`table:${tableId}`) ?? "{}",
      ) as Partial<TablePreference>;
      if (dataTablePageSizes.includes(saved.pageSize ?? 0)) {
        latest.current.pageSize = saved.pageSize;
        setPageSizeState(saved.pageSize as number);
      }
    } catch {
      // A broken saved value falls back to the default.
    }
  }, [local, tableId]);

  const visibleColumns = useMemo(
    () => columns.filter((column) => !hidden.includes(column.id)),
    [columns, hidden],
  );

  const getWidth = useCallback(
    (column: DataTableColumn) =>
      Math.max(
        column.minWidth ?? defaultMinColumnWidth,
        widths[column.id] ?? column.width,
      ),
    [widths],
  );

  const toggleColumn = useCallback(
    (id: string) => {
      const next = hidden.includes(id)
        ? hidden.filter((value) => value !== id)
        : columns.length - hidden.length > 1
          ? [...hidden, id]
          : hidden;
      if (next === hidden) return;
      setHidden(next);
      persist({ hidden: next });
    },
    [columns.length, hidden, persist],
  );

  const resetColumns = useCallback(() => {
    setHidden([]);
    setWidths({});
    persist({ hidden: [], widths: {} });
  }, [persist]);

  const previewWidth = useCallback((id: string, width: number) => {
    setWidths((current) => ({ ...current, [id]: width }));
    latest.current = {
      hidden: latest.current.hidden,
      widths: { ...latest.current.widths, [id]: width },
    };
  }, []);

  const commitWidths = useCallback(() => {
    persist({});
  }, [persist]);

  const setPageSize = useCallback(
    (size: number) => {
      setPageSizeState(size);
      setPage(0);
      persist({ pageSize: size });
    },
    [persist],
  );

  /** Keeps the page in range when the number of rows shrinks. */
  const getPage = useCallback(
    (total: number) =>
      Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1)),
    [page, pageSize],
  );

  /** Position of the first shown row within the whole list. */
  const pageOffset = useCallback(
    (total: number) => getPage(total) * pageSize,
    [getPage, pageSize],
  );

  const pageRows = useCallback(
    <Row>(rows: Row[]) => {
      const start = getPage(rows.length) * pageSize;
      return rows.slice(start, start + pageSize);
    },
    [getPage, pageSize],
  );

  const tableStyle = useMemo(
    () => ({
      tableLayout: "fixed" as const,
      width: "100%",
      minWidth:
        visibleColumns.reduce((total, column) => total + getWidth(column), 0) +
        leadingWidth +
        trailingWidth,
    }),
    [getWidth, leadingWidth, trailingWidth, visibleColumns],
  );

  return {
    columns,
    leadingWidth,
    visibleColumns,
    hidden,
    isVisible: (id: string) => !hidden.includes(id),
    getWidth,
    toggleColumn,
    resetColumns,
    previewWidth,
    commitWidths,
    tableStyle,
    pageSize,
    setPageSize,
    getPage,
    pageOffset,
    setPage,
    pageRows,
  };
}

export type DataTableState = ReturnType<typeof useDataTable>;
