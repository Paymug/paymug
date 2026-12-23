import { getSessionUser } from "@/lib/auth";
import { listOrdersByUser } from "@/lib/db";
import { listOriginVisitsByEmail } from "@/lib/customer-origin";
import { listVisitorIdentities } from "@/lib/visitor-identities";
import { dashboardPageClass } from "@/components/dashboard/dashboard.styles";
import { OrdersWorkspace } from "./OrdersWorkspace";
import {
  buildDashboardOrderItems,
  groupOrderAttempts,
} from "./orders-page.utils";
import { toWallClockIso } from "@/lib/timezone";
import { getTablePage } from "@/lib/table-preferences";
import { getDashboardPeriod } from "../dashboard-period.utils";
import { matchesSearch, orderSearchFields } from "../table-search.utils";
import { DashboardTrends } from "../DashboardTrends";
import type { DashboardOverviewSearchParams } from "../dashboard-overview.types";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<DashboardOverviewSearchParams & { page?: string; q?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const orders = await listOrdersByUser(
    user.id,
    user.activeStoreId,
    user.environment
  );
  const period = await getDashboardPeriod(user, await searchParams);
  const paidOrders = orders.filter((order) => order.status === "paid");
  const currency = paidOrders[0]?.currency || "USD";
  const paid = paidOrders.map((order) => ({
    at: toWallClockIso(order.paidAt || order.createdAt, user.timezone),
  }));
  // Money only adds up within one currency.
  const revenue = paidOrders.flatMap((order, index) =>
    order.currency === currency
      ? [{ at: paid[index].at, value: order.amount }]
      : [],
  );
  // Only the orders behind the rows on screen are filled in and sent.
  const query = (await searchParams).q ?? "";
  const { rows, page, total } = await getTablePage(
    user.id,
    "orders",
    groupOrderAttempts(
      orders.filter((order) => period.includes(order.paidAt || order.createdAt)),
    ).filter((group) =>
      group.attempts.some((order) =>
        matchesSearch(query, orderSearchFields(order)),
      ),
    ),
    (await searchParams).page,
  );
  const pageOrders = rows.flatMap((group) => group.attempts);
  const emails = new Set(
    pageOrders.map((order) => order.customerEmail.trim().toLowerCase()),
  );
  const identities = (
    await listVisitorIdentities(user.activeStoreId, user.environment)
  ).filter((identity) => emails.has(identity.email.trim().toLowerCase()));
  const originVisitsByEmail = await listOriginVisitsByEmail(
    user.activeStoreId,
    user.environment,
    identities,
  );
  const items = await buildDashboardOrderItems(
    user.id,
    user.environment,
    pageOrders,
    originVisitsByEmail,
  );

  return (
    <div className={dashboardPageClass}>
      <h1 className="sr-only">Orders</h1>
      <DashboardTrends
        period={period.pickerProps(orders.map((order) => order.createdAt))}
        currency={currency}
        metrics={[
          { key: "orders", label: "Paid orders", format: "number", points: paid },
          { key: "revenue", label: "Revenue", format: "money", points: revenue },
          {
            key: "average",
            label: "Average order value",
            format: "money",
            points: revenue,
            per: paid,
          },
        ]}
      />
      <OrdersWorkspace orders={items} page={page} total={total} />
    </div>
  );
}
