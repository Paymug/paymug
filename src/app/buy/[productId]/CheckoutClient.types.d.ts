import type { CheckoutDisplays } from "@/lib/checkout-display.types";
import type { CheckoutCustomData } from "@/lib/checkout-custom-data.types";
import type {
  ProviderFee,
  TransactionFeeProduct,
} from "@/lib/product-pricing.types";

export interface CheckoutClientProps {
  storeId: string;
  productId: string;
  productName: string;
  productPrice: number;
  defaultProductPrice: number;
  customAmountEnabled: boolean;
  allowNote: boolean;
  notePlaceholder?: string | null;
  customAmount?: number;
  custom: CheckoutCustomData;
  extraSeatsEnabled?: boolean;
  extraSeats?: number;
  extraSeatLabel?: string;
  /** Cost of the extra seats in cents, already included in productPrice. */
  extraSeatsPrice?: number;
  /** The order only adds seats to an existing license. */
  seatAddOn?: boolean;
  /** Seat add-on only: most seats that can still be added. */
  maxExtraSeats?: number;
  /** Seat add-on only: changes the seat count without leaving the page. */
  onExtraSeatsChange?(seats: number): void;
  /** Email of the license owner; the buyer cannot change it. */
  lockedEmail?: string;
  /** Prefills the email field from `?email=`; the buyer can still edit it. */
  initialEmail?: string;
  /** Preselects a payment method from `?method=`; ignored when unavailable. */
  initialMethod?: string;
  affiliateRef?: string;
  initialDiscountCode?: string;
  /** Charged by methods without their own fee. */
  storeFee: Omit<TransactionFeeProduct, "price">;
  /** Methods with their own fee, by method id. */
  providerFees?: Record<string, ProviderFee>;
  /** Methods with a saved "How it opens" choice, by method id. */
  displays?: CheckoutDisplays;
  paypalClientId?: string;
  stripeEnabled: boolean;
  /** Set when the store sells through a ready payment provider plugin. */
  pluginProviders?: Array<{
    id: string;
    name: string;
    subscriptions: boolean;
    /** Set when this method charges in another currency. */
    conversion?: { currency: string; factor: number };
    transfer: boolean;
    /** Its card form shows on the page instead of behind a button. */
    cardForm: boolean;
  }>;
  mode: "sandbox" | "live";
  /** Method ids in the seller's order: the first is picked at the start. */
  methodOrder?: string[];
  currency: string;
  /** Recurring product subscription checkout. */
  isSubscription?: boolean;
  billingSummary?: string | null;
  /** Free trial length in days; when set, the first charge is due after the trial. */
  trialDays?: number;
  priceSuffix?: string;
  abandonmentEnabled?: boolean;
  abandonmentQuestion?: string | null;
  abandonmentOptions?: string[];
}

export interface CheckoutPricingPreview {
  subtotal: number;
  discountAmount: number;
  transactionFeeAmount: number;
  total: number;
}

export interface DiscountPreviewResponse extends CheckoutPricingPreview {
  valid: true;
  code?: string;
  subscriptionPeriods?: number;
}

export interface CompleteFreePurchaseInput {
  productId: string;
  customAmount?: number;
  custom?: CheckoutCustomData;
  customerEmail: string;
  customerName?: string;
  discountCode?: string;
  affiliateCode?: string;
  marketingOptIn?: boolean;
}

export interface CompleteFreePurchaseResponse {
  order: {
    id: string;
    status: string;
    productName: string;
    amount: number;
    currency: string;
    customerEmail: string;
    deliveryContent?: string;
    paidAt?: string;
  };
}

export interface PaymentMethodTilesProps {
  methods: Array<{ id: string; name: string; transfer?: boolean }>;
  selected: string;
  onSelect(id: string): void;
}
