"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TablePreference } from "@/lib/table-preferences.types";
import { useInitialTablePreferences } from "./TablePreferencesProvider";
import type { DataTableColumn, ServerPaging } from "./data-table.types";
import {
  dataTablePageSizes,
  defaultPageSize,
} from "@/lib/table-page.utils";

const defaultMinColumnWidth = 60;
// Latest choices per table; the layout's copy is not reloaded between pages.
const changed = new Map<string, TablePreference>();

interface DataTableOptions {
  /** Width of a fixed column rendered before the managed columns (px). */
  leadingWidth?: number;
  /** Width of the trailing column holding the columns menu (px). */
  trailingWidth?: number;
  /** Keep settings in this browser, for pages without a merchant session. */
  local?: boolean;
  /** Set when `pageRows` receives only the rows of the page on screen. */
  server?: ServerPaging;
}

export function useDataTable(
  tableId: string,
  columns: DataTableColumn[],
  {
    leadingWidth = 0,
    trailingWidth = 48,
    local = false,
    server,
  }: DataTableOptions = {},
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
  const [localPage, setLocalPage] = useState(0);
  const page = server ? server.page : localPage;
  const setPage = (next: number) =>
    server ? server.load(next) : setLocalPage(next);
  const latest = useRef<TablePreference>({ hidden, widths, pageSize });

  const persist = useCallback(
    async (changes: Partial<TablePreference>) => {
      const next = { ...latest.current, ...changes };
      latest.current = next;
      changed.set(tableId, next);
      if (local) {
        window.localStorage.setItem(`table:${tableId}`, JSON.stringify(next));
        return;
      }
      await fetch("/api/table-preferences", {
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
      void persist({ hidden: next });
    },
    [columns.length, hidden, persist],
  );

  const resetColumns = useCallback(() => {
    setHidden([]);
    setWidths({});
    void persist({ hidden: [], widths: {} });
  }, [persist]);

  const previewWidth = useCallback((id: string, width: number) => {
    setWidths((current) => ({ ...current, [id]: width }));
    latest.current = {
      hidden: latest.current.hidden,
      widths: { ...latest.current.widths, [id]: width },
    };
  }, []);

  const commitWidths = useCallback(() => {
    void persist({});
  }, [persist]);

  async function setPageSize(size: number) {
    setPageSizeState(size);
    if (!server) setLocalPage(0);
    // The server reads the saved size, so save before asking for rows.
    await persist({ pageSize: size });
    server?.load(0, true);
  }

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
      if (server) return rows;
      const start = getPage(rows.length) * pageSize;
      return rows.slice(start, start + pageSize);
    },
    [getPage, pageSize, server],
  );

  // Columns share the width the table has, so it never scrolls sideways.
  const tableStyle = useMemo(
    () => ({ tableLayout: "fixed" as const, width: "100%" }),
    [],
  );
  const totalWidth = visibleColumns.reduce(
    (total, column) => total + getWidth(column),
    0,
  );
  const getShare = (column: DataTableColumn) =>
    `${(getWidth(column) / totalWidth) * 100}%`;

  return {
    columns,
    leadingWidth,
    trailingWidth,
    visibleColumns,
    hidden,
    isVisible: (id: string) => !hidden.includes(id),
    getWidth,
    getShare,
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
    loading: server?.loading ?? false,
  };
}

export type DataTableState = ReturnType<typeof useDataTable>;
