import "server-only";

import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { visitorEvents } from "@/db/schema";
import { getDb } from "@/db";
import { uid } from "./utils";
import type { PayPalMode } from "./types";
import type {
  RecordVisitorEventInput,
  VisitorEvent,
} from "./visitor-analytics.types";

export async function recordVisitorEvent(input: RecordVisitorEventInput): Promise<void> {
  const db = await getDb();
  await db.insert(visitorEvents).values({
    id: uid(),
    ...input,
    createdAt: new Date().toISOString(),
  });
}

export async function listVisitorEvents(
  storeId: string,
  environment: PayPalMode,
  startDate: string,
  endDate: string,
): Promise<VisitorEvent[]> {
  const db = await getDb();
  return db.query.visitorEvents.findMany({
    // Only what the pages read; every row is also sent on to the browser.
    columns: {
      visitorId: true,
      path: true,
      source: true,
      device: true,
      os: true,
      city: true,
      country: true,
      createdAt: true,
    },
    where: and(
      eq(visitorEvents.storeId, storeId),
      eq(visitorEvents.environment, environment),
      gte(visitorEvents.createdAt, `${startDate}T00:00:00.000Z`),
      lte(visitorEvents.createdAt, `${endDate}T23:59:59.999Z`),
    ),
    orderBy: [asc(visitorEvents.createdAt)],
  });
}

/** Distinct visit minutes (UTC, `YYYY-MM-DDTHH:MM`) so callers can derive local days. */
export async function listVisitorVisitMinutes(
  storeId: string,
  environment: PayPalMode,
  visitorIds: string[],
): Promise<Array<{ visitorId: string; minute: string }>> {
  if (visitorIds.length === 0) return [];
  const db = await getDb();
  const minute = sql<string>`substr(${visitorEvents.createdAt}, 1, 16)`;
  // D1 caps bound parameters at 100 per query; leave room for storeId.
  const chunkSize = 90;
  const results: Array<{ visitorId: string; minute: string }> = [];
  for (let offset = 0; offset < visitorIds.length; offset += chunkSize) {
    const rows = await db
      .selectDistinct({ visitorId: visitorEvents.visitorId, minute })
      .from(visitorEvents)
      .where(
        and(
          eq(visitorEvents.storeId, storeId),
          eq(visitorEvents.environment, environment),
          inArray(
            visitorEvents.visitorId,
            visitorIds.slice(offset, offset + chunkSize),
          ),
        ),
      );
    results.push(...rows);
  }
  return results;
}

export async function getEarliestVisitorEventDate(
  storeId: string,
  environment: PayPalMode,
): Promise<string | undefined> {
  const db = await getDb();
  const event = await db.query.visitorEvents.findFirst({
    columns: { createdAt: true },
    where: and(
      eq(visitorEvents.storeId, storeId),
      eq(visitorEvents.environment, environment),
    ),
    orderBy: [asc(visitorEvents.createdAt)],
  });
  return event?.createdAt;
}
