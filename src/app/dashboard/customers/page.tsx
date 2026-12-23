import { cookies } from "next/headers";
import { dashboardPageClass } from "@/components/dashboard/dashboard.styles";
import { getSessionUser } from "@/lib/auth";
import { listCustomerAccountsByEmails } from "@/lib/customer-accounts";
import { getCustomerId } from "@/lib/customer-link.utils";
import { listStoreCustomerEmailPreferences } from "@/lib/customer-email-preferences";
import { listAbandonmentResponses } from "@/lib/abandonment-responses";
import { listOrdersByUser } from "@/lib/db";
import { listFeatureRecords } from "@/lib/feature-records";
import { getStoreById } from "@/lib/stores";
import { listVisitorIdentities } from "@/lib/visitor-identities";
import { listVisitorVisitMinutes } from "@/lib/visitor-analytics";
import { toWallClockIso } from "@/lib/timezone";
import { listOriginVisitsByEmail } from "@/lib/customer-origin";
import { getTablePage } from "@/lib/table-preferences";
import {
  dashboardFilterCookieName,
  parseDashboardFilterCookie,
  parseDashboardFilterState,
} from "../dashboard-filter.utils";
import type { DashboardOverviewSearchParams } from "../dashboard-overview.types";
import { CustomersWorkspace } from "./CustomersWorkspace";
import { buildCustomerSummaries } from "./customers-page.utils";

export default async function CustomersPage({
  params,
  searchParams,
}: {
  /** Set on /dashboard/customers/[id], which opens that customer. */
  params: Promise<{ id?: string }>;
  searchParams: Promise<DashboardOverviewSearchParams & { page?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;

  const cookieJar = await cookies();
  const filter = parseDashboardFilterState(
    await searchParams,
    parseDashboardFilterCookie(
      cookieJar.get(dashboardFilterCookieName)?.value,
      user.timezone,
    ),
    user.timezone,
  );

  const [
    orders,
    subscriptions,
    licenses,
    subscribers,
    emailPreferences,
    abandonmentResponses,
  ] = await Promise.all([
    listOrdersByUser(user.id, store.id, user.environment),
    listFeatureRecords(user.id, "subscriptions", user.environment),
    listFeatureRecords(user.id, "licenses", user.environment),
    listFeatureRecords(user.id, "subscribers", user.environment),
    listStoreCustomerEmailPreferences(store.id, user.environment),
    listAbandonmentResponses({
      userId: user.id,
      storeId: store.id,
      environment: user.environment,
    }),
  ]);

  const customerEmails = new Set<string>();
  for (const order of orders) customerEmails.add(order.customerEmail);
  for (const subscription of subscriptions) {
    if (subscription.subtitle) customerEmails.add(subscription.subtitle);
  }
  for (const license of licenses) {
    const email =
      typeof license.data.customerEmail === "string"
        ? license.data.customerEmail
        : license.subtitle;
    if (email) customerEmails.add(email);
  }
  const accounts = await listCustomerAccountsByEmails([...customerEmails], user.environment);

  const identities = await listVisitorIdentities(store.id, user.environment);
  const originVisitsByEmail = await listOriginVisitsByEmail(
    store.id,
    user.environment,
    identities,
  );
  const visitorIds = [...new Set(identities.map((identity) => identity.visitorId))];
  const visitMinutes = await listVisitorVisitMinutes(
    store.id,
    user.environment,
    visitorIds,
  );
  const emailByVisitorId = new Map(
    identities.map((identity) => [identity.visitorId, identity.email]),
  );
  const daysByEmail = new Map<string, Set<string>>();
  for (const { visitorId, minute } of visitMinutes) {
    const email = emailByVisitorId.get(visitorId);
    if (!email) continue;
    const day = toWallClockIso(`${minute}:00.000Z`, user.timezone).slice(0, 10);
    const days = daysByEmail.get(email) ?? new Set<string>();
    days.add(day);
    daysByEmail.set(email, days);
  }
  const returningEmails = [...daysByEmail.entries()]
    .filter(([, days]) => days.size >= 2)
    .map(([email]) => email);

  const customers = buildCustomerSummaries({
    orders,
    subscriptions,
    licenses,
    subscribers,
    accounts,
    storeEmailPreferences: emailPreferences,
    abandonmentResponses,
    returningEmails,
    originVisitsByEmail,
    defaultCurrency: store.currency,
  });

  const { id } = await params;
  const openCustomer = id
    ? customers.find((customer) => getCustomerId(customer.email) === id)
    : undefined;

  const { rows, page, total } = await getTablePage(
    user.id,
    "customers",
    customers,
    (await searchParams).page,
  );
  const stats = {
    total,
    new: customers.filter((customer) => {
      const firstSeen = toWallClockIso(customer.firstSeen, user.timezone).slice(0, 10);
      return firstSeen >= filter.startDate && firstSeen <= filter.endDate;
    }).length,
    returning: customers.filter((customer) => customer.isReturning).length,
  };

  return (
    <div className={dashboardPageClass}>
      <CustomersWorkspace
        customers={rows}
        openCustomer={openCustomer}
        page={page}
        stats={stats}
        currency={store.currency}
      />
    </div>
  );
}
