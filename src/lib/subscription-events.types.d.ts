export type SubscriptionEventType =
  | "started"
  | "trial_started"
  | "activated"
  | "payment"
  | "payment_failed"
  | "past_due"
  | "paused"
  | "resumed"
  | "suspended"
  | "cancel_scheduled"
  | "cancelled"
  | "expired"
  | "status_changed";

/** One thing that happened to a subscription, whatever the payment provider. */
export interface SubscriptionEvent {
  type: SubscriptionEventType;
  /** ISO date and time. */
  at: string;
  /** Money in cents, for payments. */
  amount?: number;
  currency?: string;
  /** Extra words, e.g. who cancelled. */
  detail?: string;
}
