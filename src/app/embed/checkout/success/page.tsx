import { headers } from "next/headers";
import { CheckoutSuccess } from "@/app/checkout/success/CheckoutSuccess";
import { findOrderById } from "@/lib/db";
import { findFeatureRecord } from "@/lib/feature-records";
import { syncPluginSubscription } from "@/lib/payment-plugins/subscription";
import { getRequestOrigin } from "@/lib/request-origin.utils";

type Props = {
  searchParams: Promise<{ orderId?: string; recordId?: string }>;
};

/** Asks the provider about a new subscription instead of only awaiting its webhook. */
async function syncSubscription(orderId: string, recordId: string) {
  const [order, record] = await Promise.all([
    findOrderById(orderId),
    findFeatureRecord(recordId),
  ]);
  if (
    order?.status !== "pending" ||
    record?.feature !== "subscriptions" ||
    record.data.orderId !== orderId ||
    typeof record.data.pluginSubscriptionRef !== "string"
  ) {
    return;
  }
  try {
    await syncPluginSubscription(
      record.id,
      getRequestOrigin(await headers()) || "http://localhost",
    );
  } catch (error) {
    console.error("Subscription sync failed", {
      recordId: record.id,
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

export default async function EmbedSuccessPage({ searchParams }: Props) {
  const { orderId, recordId } = await searchParams;
  if (orderId && recordId) await syncSubscription(orderId, recordId);
  return <CheckoutSuccess orderId={orderId} embedded />;
}
