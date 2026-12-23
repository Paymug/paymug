import { dashboardPageClass } from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { listCustomerAccountsByEmails } from "@/lib/customer-accounts";
import { listFeatureRecords } from "@/lib/feature-records";
import { getStoreById } from "@/lib/stores";
import { toWallClockIso } from "@/lib/timezone";
import { getTablePage } from "@/lib/table-preferences";
import { getDashboardPeriod } from "../dashboard-period.utils";
import { matchesSearch, licenseSearchFields } from "../table-search.utils";
import { DashboardTrends } from "../DashboardTrends";
import type { DashboardOverviewSearchParams } from "../dashboard-overview.types";
import { LicensesWorkspace } from "./LicensesWorkspace";
import { buildLicenseRows } from "./licenses-page.utils";

export default async function LicensesPage({
  searchParams,
}: {
  searchParams: Promise<DashboardOverviewSearchParams & { page?: string; q?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;

  const period = await getDashboardPeriod(user, await searchParams);

  const [licenses, customerRecords] = await Promise.all([
    listFeatureRecords(user.id, "licenses", user.environment),
    listFeatureRecords(user.id, "customers", user.environment),
  ]);

  const customerEmails = new Set<string>();
  for (const license of licenses) {
    const email =
      typeof license.data.customerEmail === "string"
        ? license.data.customerEmail
        : license.subtitle;
    if (email) customerEmails.add(email);
  }
  const accounts = await listCustomerAccountsByEmails([...customerEmails], user.environment);

  const customerNames = new Map<string, string>();
  for (const record of customerRecords) {
    if (record.subtitle) {
      customerNames.set(record.subtitle.trim().toLowerCase(), record.title);
    }
  }

  const rows = buildLicenseRows({ licenses, accounts, customerNames });
  const periodRows = rows.filter((row) => period.includes(row.issuedAt));
  const issued = rows.map((row) => ({
    at: toWallClockIso(row.issuedAt, user.timezone),
  }));
  const activations = rows.flatMap((row) =>
    row.activations.map((activation) => ({
      at: toWallClockIso(activation.activatedAt, user.timezone),
    })),
  );

  const query = (await searchParams).q ?? "";
  const paged = await getTablePage(
    user.id,
    "licenses",
    periodRows.filter((row) => matchesSearch(query, licenseSearchFields(row))),
    (await searchParams).page,
  );

  return (
    <div className={dashboardPageClass}>
      <h1 className="sr-only">Licenses</h1>
      <DashboardTrends
        period={period.pickerProps(rows.map((row) => row.issuedAt))}
        metrics={[
          { key: "new", label: "New licenses", format: "number", points: issued },
          {
            key: "activations",
            label: "New activations",
            format: "number",
            points: activations,
          },
          {
            key: "total",
            label: "Total licenses",
            format: "number",
            points: issued,
            cumulative: true,
          },
        ]}
      />
      <LicensesWorkspace
        licenses={paged.rows}
        page={paged.page}
        total={paged.total}
      />
    </div>
  );
}
