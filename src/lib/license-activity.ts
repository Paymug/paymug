import "server-only";

import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { featureRecords } from "@/db/schema";

/** Writes only this one field, so it cannot undo a change made at the same time. */
export async function markLicenseChecked(licenseId: string): Promise<void> {
  const db = await getDb();
  await db
    .update(featureRecords)
    .set({
      data: sql`json_set(${featureRecords.data}, '$.lastCheckedAt', ${new Date().toISOString()})`,
    })
    .where(eq(featureRecords.id, licenseId));
}
