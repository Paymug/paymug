export interface WhopCheckout {
  id: string;
  purchase_url: string;
  variant?: { id: string } | null;
}

export interface WhopMoney {
  amount: string | number;
}

export interface WhopPayment {
  id: string;
  currency?: string;
  paid_at?: string | null;
  total?: WhopMoney | null;
  surcharge?: WhopMoney | null;
  tax?: { amount?: WhopMoney | null; behavior?: string | null } | null;
  failure_message?: string | null;
}

export interface WhopMembership {
  id: string;
  status: string;
  cancel_at_period_end?: boolean;
}

export interface WhopHook {
  id: string;
  url: string;
  webhook_secret?: string | null;
}

export interface WhopList<T> {
  data: T[];
}

export interface WhopWebhook {
  type: string;
  /** A payment or a membership, by `type`. */
  data?: WhopPayment & {
    variant_id?: string | null;
    metadata?: Record<string, unknown> | null;
  };
}

export interface WhopProduct {
  id: string;
  title: string;
}
