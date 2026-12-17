import {
  dashboardPageClass,
  dashboardPageCopyClass,
} from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { listPaymentReports } from "@/lib/payment-issue-reports";
import { getStoreById } from "@/lib/stores";
import { getTablePage } from "@/lib/table-preferences";
import { ReportsWorkspace } from "./ReportsWorkspace";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;
  const reports = await listPaymentReports(user.id, store.id, user.environment);
  const { rows, page, total } = await getTablePage(
    user.id,
    "payment-reports",
    reports,
    (await searchParams).page,
  );

  return (
    <div className={dashboardPageClass}>
      <h1 className="sr-only">Reports</h1>
      <p className={dashboardPageCopyClass}>
        Payment problems your buyers reported from checkout.
      </p>
      <ReportsWorkspace reports={rows} page={page} total={total} />
    </div>
  );
}
