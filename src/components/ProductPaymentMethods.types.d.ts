import type { PaymentMethodOption } from "@/lib/payment-methods.types";

export interface ProductPaymentMethodsResponse {
  custom: string[] | null;
  storeMethods: string[];
  methods: PaymentMethodOption[];
  error?: string;
}
