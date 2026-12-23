import type { ProductFile } from "./product-files.types";
import type { CheckoutCustomData } from "./checkout-custom-data.types";
import type { ProductExtraSeatTier } from "./extra-seats.types";
import type {
  ProductBundle,
  ProductOption,
} from "./product-configurations.types";
import type { ProductVariantRecord } from "./product-variants";

export type PayPalMode = "sandbox" | "live";
/** "paypal", "stripe", or the id of a payment provider plugin. */
export type PaymentGateway = "paypal" | "stripe" | (string & {});
export type OrderGateway = PaymentGateway | "free" | "lemonsqueezy" | "polar" | "paddle" | "dodo";
export type AffiliateCommissionType = "percentage" | "fixed";
export type AffiliateCommissionDuration = "one_time" | "recurring";
export type AffiliateAttributionModel = "first_click" | "last_click";

export type ProductStatus = "draft" | "published";
export type ProductBillingType = "one_time" | "subscription";
export type ProductIntervalUnit = "week" | "month" | "year";
export type ProductLicenseUpdatePeriodUnit =
  | "day"
  | "week"
  | "month"
  | "year";
export type ProductLicenseType = "standard" | "perpetual";

export type OrderStatus = "pending" | "paid" | "failed" | "refunded";

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  storeName: string;
  storeSlug: string;
  storeCoverImageUrl?: string;
  storeEmailFrom?: string;
  storeEmailReplyTo?: string;
  activeStoreId: string;
  primaryStoreId: string;
  environment: PayPalMode;
  githubOAuthHostname?: string;
  /** IANA time zone used for dashboard analytics and timestamps. */
  timezone: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  storeName: string;
  storeSlug: string;
  storeCoverImageUrl?: string;
  storeEmailFrom?: string;
  storeEmailReplyTo?: string;
  activeStoreId: string;
  primaryStoreId: string;
  environment: PayPalMode;
  timezone: string;
  createdAt: string;
}

export interface Store {
  id: string;
  userId: string;
  /** Which version of the store these settings are. */
  environment: PayPalMode;
  name: string;
  slug: string;
  domain?: string;
  description: string;
  logoImageUrl?: string;
  coverImageUrl?: string;
  emailFrom?: string;
  emailReplyTo?: string;
  paymentCredentialSourceStoreId?: string;
  paymentGateway: PaymentGateway;
  githubCredentialSourceStoreId?: string;
  affiliatesEnabled: boolean;
  affiliateCommissionType: AffiliateCommissionType;
  affiliateCommissionValue: number;
  affiliateCommissionDuration: AffiliateCommissionDuration;
  affiliateAttributionModel: AffiliateAttributionModel;
  emailCampaignsEnabled: boolean;
  abandonedCheckoutRemindersEnabled: boolean;
  abandonedCheckoutEmailSubject?: string;
  abandonedCheckoutEmailBody?: string;
  analyticsEnabled: boolean;
  displayPurchasesEnabled: boolean;
  /** Comma-separated analytics overlay metrics (for example "orders,revenue"). */
  analyticsCommerceMetric?: string;
  abandonmentPopupEnabled: boolean;
  /** Calculate and collect tax at Stripe Checkout with Stripe Tax. */
  stripeTaxEnabled: boolean;
  abandonmentQuestion?: string;
  abandonmentOptions: string[];
  currency: string;
  transactionFeeType: "fixed" | "percentage";
  transactionFeeValue: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PayPalConnection {
  userId: string;
  clientId: string;
  /** AES-encrypted secret */
  clientSecretEncrypted: string;
  mode: PayPalMode;
  connectedAt: string;
  merchantEmail?: string;
  webhookId?: string;
  webhookUrl?: string;
  webhookStatus: "not_configured" | "active" | "manual_required" | "error";
  webhookError?: string;
}

export interface StripeConnection {
  userId: string;
  /** AES-encrypted Stripe secret key. */
  secretKeyEncrypted: string;
  webhookSecretEncrypted?: string;
  accountId: string;
  mode: PayPalMode;
  connectedAt: string;
}

export interface Product {
  id: string;
  userId: string;
  storeId: string;
  categoryId?: string;
  categoryIds: string[];
  purchaseCount: number;
  options: ProductOption[];
  /** Native variants. `options` mirrors these (id, name, price) for older code. */
  variants?: ProductVariantRecord[];
  /** Set when this product is the effective view of one variant. */
  variantId?: string;
  variantName?: string;
  minPrice?: number | null;
  suggestedPrice?: number | null;
  bundles: ProductBundle[];
  environment: PayPalMode;
  name: string;
  slug: string;
  description: string;
  price: number; // cents
  transactionFeeType: "fixed" | "percentage";
  /** Fixed transaction fee in cents or percentage fee in basis points. */
  transactionFeeValue: number;
  currency: string;
  status: ProductStatus;
  /** Keeps a published product accessible by direct URL but out of store listings. */
  hideFromStorefront: boolean;
  imageUrl?: string;
  /** Optional delivery content (download link, license key text, etc.) */
  deliveryContent?: string;
  /** Optional destination shown after a completed purchase. */
  redirectUrl?: string;
  /** Send the buyer to a per-checkout return URL automatically after payment. */
  autoRedirect: boolean;
  productFiles: ProductFile[];
  generateLicense: boolean;
  /** A perpetual license keeps usage active while updates expire separately. */
  licenseType: ProductLicenseType;
  licenseUpdatePeriodUnit?: ProductLicenseUpdatePeriodUnit | null;
  licenseUpdatePeriodCount: number;
  /** Maximum active devices, or null for unlimited devices. */
  licenseSeatLimit: number | null;
  /** Locks the license to the first installation that activates it. */
  licenseSingleDevice: boolean;
  /** Lets buyers purchase seats beyond licenseSeatLimit. Needs a limited seat count. */
  extraSeatsEnabled: boolean;
  /** Graduated per-seat prices (cents) for extra seats, sorted by `from`. */
  extraSeatTiers: ProductExtraSeatTier[];
  /** Buyer-facing name for extra seats; empty uses the default label. */
  extraSeatLabel: string;
  /** One-time purchase or recurring subscription. */
  billingType: ProductBillingType;
  /** Allows one-time checkout links to override the default price. */
  customAmountEnabled: boolean;
  /** Lets buyers leave an optional note with their purchase. */
  allowNote: boolean;
  /** Placeholder text shown in the buyer's note field. */
  notePlaceholder?: string | null;
  /** Billing period unit when billingType is subscription. */
  intervalUnit?: ProductIntervalUnit | null;
  /** Number of interval units per billing period (e.g. 2 weeks). */
  intervalCount: number;
  /** Free trial length in days (subscription only). */
  trialDays: number;
  githubRepoOwner?: string | null;
  githubRepoName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductCategory {
  id: string;
  userId: string;
  storeId: string;
  environment: PayPalMode;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  visibleOnStorefront: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Lean order projection used by dashboard metrics and charts. */
export type OrderMetric = Pick<
  Order,
  | "id"
  | "productId"
  | "amount"
  | "currency"
  | "status"
  | "customerEmail"
  | "transactionFeeAmount"
  | "affiliateId"
  | "environment"
  | "createdAt"
  | "paidAt"
  | "variantId"
  | "variantName"
>;

/** Lean product projection for dashboard filters and counts. */
export type ProductSummary = Pick<Product, "id" | "name" | "slug" | "status">;

export interface Order {
  id: string;
  userId: string;
  storeId: string;
  productId: string;
  productName: string;
  productDescription?: string;
  productPrice?: number;
  deliveryContent?: string;
  productFiles: ProductFile[];
  githubRepoOwner?: string | null;
  githubRepoName?: string | null;
  amount: number; // cents
  currency: string;
  /** What the buyer pays when it was converted from `amount`. */
  chargeAmount?: number;
  chargeCurrency?: string;
  status: OrderStatus;
  customerEmail: string;
  customerName?: string;
  variantId?: string | null;
  variantName?: string | null;
  custom: CheckoutCustomData;
  discountCode?: string;
  discountAmount: number;
  transactionFeeAmount: number;
  affiliateId?: string;
  environment: PayPalMode;
  paypalOrderId?: string;
  paypalCaptureId?: string;
  stripeCheckoutSessionId?: string;
  stripePaymentIntentId?: string;
  gateway: OrderGateway;
  providerPaymentId?: string;
  createdAt: string;
  paidAt?: string;
  paymentFailureDetails?: string | null;
  githubUsername?: string;
  githubAccessStatus:
    | "not_required"
    | "pending"
    | "invited"
    | "existing"
    | "revoked"
    | "error";
  githubAccessManaged: boolean;
  githubInvitationId?: string;
  githubAccessError?: string;
  githubAccessGrantedAt?: string;
  githubAccessRevokedAt?: string;
}

export interface GitHubConnection {
  userId: string;
  environment: "sandbox" | "live";
  githubUserId: string;
  login: string;
  accessTokenEncrypted: string;
  scopes: string;
  connectedAt: string;
}
