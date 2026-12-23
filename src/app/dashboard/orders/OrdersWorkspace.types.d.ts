import type { OrderStatus, OrderGateway } from "@/lib/types";
import type { OrderEmailLogEntry } from "@/lib/order-email-log.types";
import type { ProductFile } from "@/lib/product-files.types";

export interface DashboardOrderLicense {
  key: string;
  status: string;
  expiresAt?: string;
  type: "standard" | "perpetual";
  perpetual: boolean;
  updatesExpireAt?: string;
  updatesActive: boolean;
}

export interface DashboardOrderTimelineEntry {
  id: string;
  status: OrderStatus;
  createdAt: string;
  paidAt?: string;
  amount: number;
  currency: string;
  gateway: OrderGateway;
  /** Origin website the customer arrived from. */
  source?: string;
  paymentFailureDetails?: string;
  /** Set while a transfer order waits for money. */
  transferReference?: string;
  /** Emails sent for this order, oldest first. */
  emails?: OrderEmailLogEntry[];
}

export interface DashboardOrderItem {
  id: string;
  productId: string;
  /** Total orders merged into this row (same customer + product). */
  orderCount?: number;
  timeline?: DashboardOrderTimelineEntry[];
  productName: string;
  productDescription?: string;
  productPrice: number;
  amount: number;
  currency: string;
  status: OrderStatus;
  customerEmail: string;
  source?: string;
  city?: string;
  country?: string;
  customerName: string;
  customerAvatarUrl?: string;
  customerNote?: string;
  discountCode?: string;
  discountAmount: number;
  transactionFeeAmount: number;
  gateway: OrderGateway;
  environment: "sandbox" | "live";
  createdAt: string;
  paidAt?: string;
  paymentFailureDetails?: string;
  transferReference?: string;
  deliveryContent?: string;
  productFiles: ProductFile[];
  license?: DashboardOrderLicense;
  githubRepository?: string;
  githubUsername?: string;
  githubAccessStatus?: string;
}

export interface OrdersWorkspaceProps {
  /** Only the rows of `page`. */
  orders: DashboardOrderItem[];
  page: number;
  total: number;
}
