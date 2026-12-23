import { dashboardPageClass } from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { listPaymentReports } from "@/lib/payment-issue-reports";
import { getStoreById } from "@/lib/stores";
import { toWallClockIso } from "@/lib/timezone";
import { getTablePage } from "@/lib/table-preferences";
import { getDashboardPeriod } from "../dashboard-period.utils";
import { matchesSearch, reportSearchFields } from "../table-search.utils";
import { DashboardTrends } from "../DashboardTrends";
import type { DashboardOverviewSearchParams } from "../dashboard-overview.types";
import { ReportsWorkspace } from "./ReportsWorkspace";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<DashboardOverviewSearchParams & { page?: string; q?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;
  const reports = await listPaymentReports(user.id, store.id, user.environment);
  const period = await getDashboardPeriod(user, await searchParams);
  const times = (status?: "open" | "resolved") =>
    reports
      .filter((entry) => !status || entry.status === status)
      .map((entry) => ({
        at: toWallClockIso(entry.createdAt, user.timezone),
      }));
  const all = times();
  const open = times("open");
  const resolved = times("resolved");
  const query = (await searchParams).q ?? "";
  const { rows, page, total } = await getTablePage(
    user.id,
    "payment-reports",
    reports.filter(
      (entry) =>
        period.includes(entry.createdAt) &&
        matchesSearch(query, reportSearchFields(entry)),
    ),
    (await searchParams).page,
  );

  return (
    <div className={dashboardPageClass}>
      <h1 className="sr-only">Reports</h1>
      <DashboardTrends
        period={period.pickerProps(reports.map((entry) => entry.createdAt))}
        metrics={[
          { key: "new", label: "New reports", format: "number", points: all },
          { key: "open", label: "Still open", format: "number", points: open },
          {
            key: "resolved",
            label: "Resolved rate",
            format: "percent",
            points: resolved,
            per: all,
          },
        ]}
      />
      <ReportsWorkspace reports={rows} page={page} total={total} />
    </div>
  );
}
