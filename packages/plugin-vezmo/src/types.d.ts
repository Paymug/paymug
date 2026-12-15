export interface VezmoToken {
  accessToken: { token: string; expiresIn?: number };
}

export interface VezmoSecurePayment {
  payment: { id: string };
  securePayment: { url: string; clientToken: string };
}

export interface VezmoWebhook {
  id: string;
  event: string;
  data?: {
    id?: string;
    paymentId?: string;
    amount?: number;
    currency?: string;
    livemode?: boolean;
    reason?: string;
    decline?: { message?: string };
  };
}
