import type { CurrencyRate } from "@/lib/currency.utils";
import type { InvoicePaymentMethod } from "@/lib/invoice-payments.types";
import type {
  InvoiceLineProduct,
  ManualInvoice,
} from "@/lib/manual-invoices.types";

export interface InvoiceCustomerOption {
  email: string;
  name: string;
}

export interface InvoiceLineDraft {
  productId: string;
  quantity: string;
  options: Record<string, string>;
}

export interface InvoicesWorkspaceProps {
  /** Only the rows of `page`. */
  invoices: ManualInvoice[];
  page: number;
  total: number;
}

export interface InvoiceEditorProps {
  /** Missing while creating. */
  invoice?: ManualInvoice;
  currency: string;
  customers: InvoiceCustomerOption[];
  products: InvoiceLineProduct[];
  paymentMethods: InvoicePaymentMethod[];
  rates: CurrencyRate[];
  storeCurrency: string;
  storeName: string;
  storeLogoImageUrl?: string;
  issuedAt: string;
  environment: ManualInvoice["environment"];
}
