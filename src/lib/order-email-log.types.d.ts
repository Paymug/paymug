export type OrderEmailKind =
  | "purchase_confirmation"
  | "payment_failed"
  | "transfer_pending"
  | "checkout_reminder";

export interface OrderEmailLogEntry {
  id: string;
  orderId: string;
  kind: OrderEmailKind | string;
  toEmail: string;
  subject: string;
  status: "sent" | "failed";
  error?: string;
  createdAt: string;
}
