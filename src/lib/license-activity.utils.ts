import type { FeatureRecord } from "./feature-records.types";
import { parseLicenseActivations } from "./license-activations.utils";

/** Latest time an app checked this license, or a device using it was seen. */
export function getLicenseLastActiveAt(
  data: FeatureRecord["data"],
): string | undefined {
  return [
    typeof data.lastCheckedAt === "string" ? data.lastCheckedAt : "",
    ...parseLicenseActivations(data.appActivations).map((item) => item.lastSeenAt),
  ]
    .sort()
    .pop() || undefined;
}

/** The earliest time a device activated this license. */
export function getLicenseFirstSeenAt(
  data: FeatureRecord["data"],
): string | undefined {
  return parseLicenseActivations(data.appActivations)
    .map((item) => item.activatedAt)
    .filter(Boolean)
    .sort()[0];
}

/** A subscription's licenses are those of the same buyer and product. */
export function withSubscriptionActivity(
  subscriptions: FeatureRecord[],
  licenses: FeatureRecord[],
): FeatureRecord[] {
  const key = (email: unknown, productId: unknown) =>
    `${String(email || "").trim().toLowerCase()}|${String(productId || "")}`;
  const earliest = new Map<string, string>();
  const latest = new Map<string, string>();
  for (const license of licenses) {
    const id = key(license.data.customerEmail ?? license.subtitle, license.data.productId);
    const first = getLicenseFirstSeenAt(license.data);
    if (first && first < (earliest.get(id) ?? "~")) earliest.set(id, first);
    const last = getLicenseLastActiveAt(license.data);
    if (last && last > (latest.get(id) ?? "")) latest.set(id, last);
  }
  return subscriptions.map((record) => ({
    ...record,
    firstSeenAt: earliest.get(key(record.subtitle, record.data.productId)),
    lastActiveAt: latest.get(key(record.subtitle, record.data.productId)),
  }));
}
