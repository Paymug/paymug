import { findCustomerByEmail } from "@/lib/customer-accounts";
import { resolveCustomerAvatarUrl } from "@/lib/customer-avatar";
import { listFeatureRecords } from "@/lib/feature-records";
import type { Order } from "@/lib/types";
import { getPlugin } from "@/lib/payment-plugins/registry";
import { getTransferReference } from "@/lib/payment-plugins/transfer";
import { getLicenseEntitlementSummary } from "@/lib/license-entitlements";
import { getOrderCustomerOrigin } from "@/lib/customer-origin.utils";
import type { OriginVisit } from "@/lib/customer-origin.types";
import { listOrderEmails } from "@/lib/order-email-log";
import type { DashboardOrderItem } from "./OrdersWorkspace.types";

function resolveProductPrice(order: Order): number {
  if (typeof order.productPrice === "number") return order.productPrice;
  return Math.max(
    0,
    order.amount + order.discountAmount - order.transactionFeeAmount
  );
}

function timeValue(value: string | undefined): number {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

type GroupableOrder = Pick<
  Order,
  "customerEmail" | "productId" | "status" | "createdAt" | "paidAt"
>;

/** A journey still waiting for payment, judged by its representative. */
export function isIncompleteJourney(order: Pick<Order, "status">): boolean {
  return order.status === "pending" || order.status === "failed";
}

/** The attempts shown as one row, newest row first. */
export function groupOrderAttempts<Row extends GroupableOrder>(
  items: Row[],
): { representative: Row; attempts: Row[] }[] {
  const groups = new Map<string, Row[]>();
  for (const item of items) {
    const key = `${item.customerEmail.trim().toLowerCase()}|${item.productId}`;
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }

  const merged: { representative: Row; attempts: Row[] }[] = [];
  for (const list of groups.values()) {
    // Walk the attempts oldest → newest. A payment (refunded later or not)
    // closes the group, so any activity after it starts a new group. Paid orders
    // count from when the money arrived, so attempts made while a bank transfer
    // was still waiting belong to the same group.
    const sorted = [...list].sort(
      (a, b) =>
        timeValue(a.paidAt || a.createdAt) - timeValue(b.paidAt || b.createdAt),
    );
    let current: Row[] = [];
    const flush = () => {
      if (current.length === 0) return;
      const paidOrders = current.filter((order) => !isIncompleteJourney(order));
      const representative = paidOrders.length
        ? paidOrders[paidOrders.length - 1]
        : [...current]
            .reverse()
            .find((order) => order.status === "pending") ??
          current[current.length - 1];
      merged.push({ representative, attempts: current });
      current = [];
    };
    for (const order of sorted) {
      current.push(order);
      if (!isIncompleteJourney(order)) flush();
    }
    flush();
  }

  return merged.sort(
    (a, b) =>
      timeValue(b.representative.createdAt) -
      timeValue(a.representative.createdAt),
  );
}

function groupOrders(
  items: DashboardOrderItem[],
  emailsByOrder: Awaited<ReturnType<typeof listOrderEmails>>,
): DashboardOrderItem[] {
  return groupOrderAttempts(items).map(({ representative, attempts }) => ({
    ...representative,
    orderCount: attempts.length,
    timeline: attempts.map((order) => ({
      id: order.id,
      status: order.status,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      amount: order.amount,
      currency: order.currency,
      gateway: order.gateway,
      source: order.source,
      paymentFailureDetails: order.paymentFailureDetails,
      transferReference: order.transferReference,
      emails: emailsByOrder.get(order.id) ?? [],
    })),
  }));
}

export async function buildDashboardOrderItems(
  userId: string,
  environment: "sandbox" | "live",
  orders: Order[],
  originVisitsByEmail: Map<string, OriginVisit[]>,
): Promise<DashboardOrderItem[]> {
  const uniqueEmails = [
    ...new Set(
      orders.map((order) => order.customerEmail.trim().toLowerCase())
    ),
  ];
  const [licenses, customers] = await Promise.all([
    listFeatureRecords(userId, "licenses", environment),
    Promise.all(
      uniqueEmails.map(async (email) => {
        const customer = await findCustomerByEmail(email, environment);
        return [email, customer] as const;
      })
    ),
  ]);

  const customerByEmail = new Map(customers);
  const licensesByOrderId = new Map(
    licenses
      .map((license) => {
        const orderId =
          typeof license.data.orderId === "string"
            ? license.data.orderId
            : "";
        if (!orderId) return null;
        const entitlement = getLicenseEntitlementSummary(license);
        return [
          orderId,
          {
            key: license.title,
            status: license.status,
            expiresAt:
              typeof license.data.expiresAt === "string"
                ? license.data.expiresAt
                : undefined,
            type: entitlement.type,
            perpetual: entitlement.perpetual,
            updatesExpireAt: entitlement.updatesExpireAt,
            updatesActive: entitlement.updatesActive,
          },
        ] as const;
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
  );

  const items = orders.map((order): DashboardOrderItem => {
    const email = order.customerEmail.trim().toLowerCase();
    const customer = customerByEmail.get(email);
    const hasGithub =
      Boolean(order.githubRepoOwner && order.githubRepoName) ||
      order.githubAccessStatus !== "not_required";

    return {
      id: order.id,
      productId: order.productId,
      productName: order.productName,
      productDescription: order.productDescription,
      productPrice: resolveProductPrice(order),
      amount: order.amount,
      currency: order.currency,
      status: order.status,
      customerEmail: order.customerEmail,
      ...getOrderCustomerOrigin(originVisitsByEmail.get(email) ?? [], order.createdAt),
      customerName:
        customer?.name ||
        order.customerName ||
        order.customerEmail.split("@")[0] ||
        order.customerEmail,
      customerAvatarUrl: resolveCustomerAvatarUrl({
        email,
        avatarImageUrl: customer?.avatarImageUrl,
      }),
      customerNote:
        typeof order.custom.note === "string" && order.custom.note.trim()
          ? order.custom.note.trim()
          : undefined,
      discountCode: order.discountCode,
      discountAmount: order.discountAmount,
      transactionFeeAmount: order.transactionFeeAmount,
      gateway: order.gateway,
      environment: order.environment,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      paymentFailureDetails: order.paymentFailureDetails ?? undefined,
      transferReference:
        order.status === "pending" && getPlugin(order.gateway, "payment")?.transfer
          ? getTransferReference(order.id)
          : undefined,
      deliveryContent:
        order.status === "paid" ? order.deliveryContent : undefined,
      productFiles: order.status === "paid" ? order.productFiles : [],
      license: licensesByOrderId.get(order.id),
      githubRepository:
        order.githubRepoOwner && order.githubRepoName
          ? `${order.githubRepoOwner}/${order.githubRepoName}`
          : undefined,
      githubUsername: order.githubUsername,
      githubAccessStatus: hasGithub ? order.githubAccessStatus : undefined,
    };
  });

  const emailsByOrder = await listOrderEmails(orders.map((order) => order.id)).catch(
    () => new Map(),
  );
  return groupOrders(items, emailsByOrder);
}
