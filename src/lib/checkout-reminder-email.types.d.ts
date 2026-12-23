export interface CheckoutReminderEmailValues {
  name: string | null;
  email: string;
  productName: string;
  storeName: string;
  checkoutUrl: string;
}

export interface CheckoutReminderEmailTemplate {
  subject?: string | null;
  body?: string | null;
}
