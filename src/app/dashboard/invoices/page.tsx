import Link from "next/link";
import {
  dashboardPrimaryButtonClass,
  dashboardPageClass,
} from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { listManualInvoices } from "@/lib/manual-invoices";
import { getStoreById } from "@/lib/stores";
import { toWallClockIso } from "@/lib/timezone";
import { getTablePage } from "@/lib/table-preferences";
import { getDashboardPeriod } from "../dashboard-period.utils";
import { matchesSearch, invoiceSearchFields } from "../table-search.utils";
import { DashboardTrends } from "../DashboardTrends";
import type { DashboardOverviewSearchParams } from "../dashboard-overview.types";
import { InvoicesWorkspace } from "./InvoicesWorkspace";

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<DashboardOverviewSearchParams & { page?: string; q?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;
  const invoices = await listManualInvoices(
    user.id,
    store.id,
    user.environment,
  );

  const period = await getDashboardPeriod(user, await searchParams);
  const currency = invoices[0]?.currency || store.currency;
  const sameCurrency = invoices.filter((entry) => entry.currency === currency);
  const amounts = (entries: typeof invoices, onPaidDay = false) =>
    entries.map((entry) => ({
      at: toWallClockIso(
        (onPaidDay && entry.paidAt) || entry.createdAt,
        user.timezone,
      ),
      value: entry.total,
    }));
  const query = (await searchParams).q ?? "";
  const { rows, page, total } = await getTablePage(
    user.id,
    "invoices",
    invoices.filter(
      (entry) =>
        period.includes(entry.createdAt) &&
        matchesSearch(query, invoiceSearchFields(entry)),
    ),
    (await searchParams).page,
  );

  return (
    <div className={dashboardPageClass}>
      <h1 className="sr-only">Invoices</h1>
      <DashboardTrends
        actions={
          <Link
            href="/dashboard/invoices/new"
            className={dashboardPrimaryButtonClass}
          >
            New invoice
          </Link>
        }
        period={period.pickerProps(invoices.map((entry) => entry.createdAt))}
        currency={currency}
        metrics={[
          {
            key: "invoiced",
            label: "Amount invoiced",
            format: "money",
            points: amounts(sameCurrency),
          },
          {
            key: "paid",
            label: "Amount paid",
            format: "money",
            points: amounts(
              sameCurrency.filter((entry) => entry.status === "paid"),
              true,
            ),
          },
          {
            key: "unpaid",
            label: "Still unpaid",
            format: "money",
            points: amounts(
              sameCurrency.filter((entry) => entry.status === "pending"),
            ),
          },
        ]}
      />
      <InvoicesWorkspace invoices={rows} page={page} total={total} />
    </div>
  );
}
