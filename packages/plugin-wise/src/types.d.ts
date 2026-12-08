export interface WiseBalanceEvent {
  event_type?: string;
  data?: {
    resource?: { profile_id?: number };
    balance_id?: number;
    currency?: string;
    transaction_type?: string;
    occurred_at?: string;
  };
}

export interface WiseStatement {
  transactions?: Array<{
    type?: string;
    referenceNumber?: string;
    amount?: { value?: number; currency?: string };
    details?: { paymentReference?: string; description?: string };
  }>;
}
