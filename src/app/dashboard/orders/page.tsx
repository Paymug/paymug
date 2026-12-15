import { getSessionUser } from "@/lib/auth";
import { listOrdersByUser } from "@/lib/db";
import { listOriginVisitsByEmail } from "@/lib/customer-origin";
import { listVisitorIdentities } from "@/lib/visitor-identities";
import {
  dashboardPageClass,
  dashboardPageCopyClass,
} from "@/components/dashboard/dashboard.styles";
import { OrdersWorkspace } from "./OrdersWorkspace";
import {
  buildDashboardOrderItems,
  groupOrderAttempts,
} from "./orders-page.utils";
import { getTablePage } from "@/lib/table-preferences";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const orders = await listOrdersByUser(
    user.id,
    user.activeStoreId,
    user.environment
  );
  // Only the orders behind the rows on screen are filled in and sent.
  const { rows, page, total } = await getTablePage(
    user.id,
    "orders",
    groupOrderAttempts(orders),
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
      <p className={dashboardPageCopyClass}>
        Payments that went to your connected gateway.
      </p>
      <OrdersWorkspace orders={items} page={page} total={total} />
    </div>
  );
}
