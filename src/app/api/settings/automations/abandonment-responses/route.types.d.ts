export interface SendAbandonmentRemindersResult {
  sent: number;
  failed: number;
  /** Bought the product since answering. */
  skipped: number;
}
