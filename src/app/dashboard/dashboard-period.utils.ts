import "server-only";

import { cookies } from "next/headers";
import { getEarliestOrderDate } from "@/lib/db";
import { toWallClockIso } from "@/lib/timezone";
import type { PublicUser } from "@/lib/types";
import {
  dashboardFilterCookieName,
  parseDashboardFilterCookie,
  parseDashboardFilterState,
} from "./dashboard-filter.utils";
import type { DashboardOverviewSearchParams } from "./dashboard-overview.types";

/** The period picked on the dashboard home, for the other dashboard pages. */
export async function getDashboardPeriod(
  user: PublicUser,
  searchParams: DashboardOverviewSearchParams,
) {
  const cookieJar = await cookies();
  const filter = parseDashboardFilterState(
    searchParams,
    parseDashboardFilterCookie(
      cookieJar.get(dashboardFilterCookieName)?.value,
      user.timezone,
    ),
    user.timezone,
  );
  const earliestOrderDate = await getEarliestOrderDate(
    user.id,
    user.activeStoreId,
    user.environment,
  );
  const localDay = (value: string) =>
    toWallClockIso(value, user.timezone).slice(0, 10);

  return {
    filter,
    includes(value: string) {
      const day = localDay(value);
      return day >= filter.startDate && day <= filter.endDate;
    },
    /** `dates` are the page's own records, so "All time" reaches all of them. */
    pickerProps(dates: Array<string | null | undefined> = []) {
      const earliestDate = [earliestOrderDate, ...dates]
        .flatMap((date) => (date ? [localDay(date)] : []))
        .sort()[0];
      return { ...filter, earliestDate };
    },
  };
}
