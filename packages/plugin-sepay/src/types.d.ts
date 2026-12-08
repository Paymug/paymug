export interface SepayIpnPayload {
  timestamp?: number;
  notification_type?: "ORDER_PAID" | "TRANSACTION_VOID" | string;
  order: {
    id?: string;
    order_id?: string;
    order_status?: string;
    order_currency?: string;
    order_amount?: string | number;
    order_invoice_number?: string;
  };
  transaction?: {
    id?: string;
    transaction_id?: string;
    transaction_status?: string;
    transaction_amount?: string | number;
    transaction_currency?: string;
  };
}
