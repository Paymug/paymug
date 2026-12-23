import type { OrderStatus } from "@/lib/types";

/** One user journey: the attempts of one email at one product. */
export interface RecentOrderJourney {
  id: string;
  createdAt: string;
  status: OrderStatus;
  incomplete: boolean;
  customerName?: string;
  customerEmail: string;
  productName: string;
  amount: number;
  currency: string;
}

export interface SendRecentOrderRemindersResult {
  sent: number;
  failed: number;
}
