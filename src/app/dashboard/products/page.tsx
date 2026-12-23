import { dashboardPageClass } from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { listOrderMetricsByUser, listProductsByUser } from "@/lib/db";
import { getStoreById } from "@/lib/stores";
import { getTablePage } from "@/lib/table-preferences";
import { getUtcQueryRange, shiftToWallClock } from "@/lib/timezone";
import { listVisitorEvents } from "@/lib/visitor-analytics";
import { getDashboardPeriod } from "../dashboard-period.utils";
import { matchesSearch, productSearchFields } from "../table-search.utils";
import type { DashboardOverviewSearchParams } from "../dashboard-overview.types";
import { ProductsWorkspace } from "./ProductsWorkspace";
import { buildProductPerformance } from "./products-page.utils";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<DashboardOverviewSearchParams & { page?: string; q?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;

  const period = await getDashboardPeriod(user, await searchParams);
  const { filter } = period;

  const queryRange = getUtcQueryRange(filter.startDate, filter.endDate);
  const [products, rawOrders, rawEvents] = await Promise.all([
    listProductsByUser(user.id, store.id, user.environment),
    listOrderMetricsByUser(user.id, store.id, user.environment),
    listVisitorEvents(
      store.id,
      user.environment,
      queryRange.startDate,
      queryRange.endDate,
    ),
  ]);
  // Count orders and visits by the user's local day.
  const orders = shiftToWallClock(rawOrders, user.timezone);
  const events = shiftToWallClock(rawEvents, user.timezone).filter((event) => {
    const day = event.createdAt.slice(0, 10);
    return day >= filter.startDate && day <= filter.endDate;
  });
  const performance = buildProductPerformance({
    orders,
    events,
    products,
    startDate: filter.startDate,
    endDate: filter.endDate,
  });

  const query = (await searchParams).q ?? "";
  const paged = await getTablePage(
    user.id,
    "products",
    products.filter((product) =>
      matchesSearch(query, productSearchFields(product)),
    ),
    (await searchParams).page,
  );

  return (
    <div className={dashboardPageClass}>
      <ProductsWorkspace
        period={period.pickerProps(rawOrders.map((order) => order.createdAt))}
        products={paged.rows}
        page={paged.page}
        total={paged.total}
        productCount={products.length}
        environment={user.environment}
        performance={performance}
        currency={store.currency}
      />
    </div>
  );
}
