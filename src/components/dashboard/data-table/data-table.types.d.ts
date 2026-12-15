export interface DataTableColumn {
  id: string;
  label: string;
  /** Default width in px. */
  width: number;
  minWidth?: number;
  align?: "left" | "right";
}

/** For tables that receive only the rows of the page on screen. */
export interface ServerPaging {
  /** Counts from 0. */
  page: number;
  loading?: boolean;
  load(page: number, resized?: boolean): void;
}
