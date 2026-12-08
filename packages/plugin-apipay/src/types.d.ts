export interface ApiPayWebhook {
  event?: string;
  /** Set on test events. */
  sandbox?: boolean;
  data?: {
    transactionId?: string;
    /** Used instead of `transactionId` by sandbox events. */
    publicId?: string;
    amount?: string;
    type?: string;
    content?: string;
    /** Set for money received by a customer's bank linked through ApiPay Connect. */
    connectedAccount?: object | null;
  };
}

export interface ApiPayBankList {
  message?: Array<{
    publicId: string;
    accountNumber?: string;
    vaNumber?: string | null;
  }>;
}

export interface ApiPayWebhookRecord {
  id: string;
  webhookUrl?: string;
}

export interface ApiPayDelivery {
  id: string;
  responseCode?: number | string | null;
}

export interface ApiPayPaymentRequest {
  publicId?: string;
  qrUrl?: string;
  content?: string;
}
