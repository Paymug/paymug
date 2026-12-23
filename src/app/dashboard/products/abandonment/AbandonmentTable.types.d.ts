export interface AbandonmentRow {
  id: string;
  date: string;
  productName?: string;
  email?: string;
  answer?: string;
  marketingOptIn: boolean;
}

export interface AbandonmentTableProps {
  /** Only the rows of `page`. */
  rows: AbandonmentRow[];
  page: number;
  total: number;
}
