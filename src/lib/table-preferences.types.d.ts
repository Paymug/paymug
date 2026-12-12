export interface TablePreference {
  hidden: string[];
  widths: Record<string, number>;
  /** Rows shown per page. */
  pageSize?: number;
}

export type TablePreferences = Record<string, TablePreference>;
