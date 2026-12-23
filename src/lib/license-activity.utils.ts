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

/** A subscription's licenses are those of the same buyer and product. */
export function withSubscriptionLastActive(
  subscriptions: FeatureRecord[],
  licenses: FeatureRecord[],
): FeatureRecord[] {
  const key = (email: unknown, productId: unknown) =>
    `${String(email || "").trim().toLowerCase()}|${String(productId || "")}`;
  const latest = new Map<string, string>();
  for (const license of licenses) {
    const at = getLicenseLastActiveAt(license.data);
    if (!at) continue;
    const id = key(license.data.customerEmail ?? license.subtitle, license.data.productId);
    if (at > (latest.get(id) ?? "")) latest.set(id, at);
  }
  return subscriptions.map((record) => ({
    ...record,
    lastActiveAt: latest.get(key(record.subtitle, record.data.productId)),
  }));
}
