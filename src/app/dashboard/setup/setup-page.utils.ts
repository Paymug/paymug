import "server-only";

import { headers } from "next/headers";
import { getSessionUser } from "@/lib/auth";
import { getRequestOrigin } from "@/lib/request-origin.utils";
import { getSetupChecklist } from "@/lib/setup-checklist";
import type { SetupChecklistGroup } from "@/lib/setup-checklist.types";

export async function loadSetupChecklist() {
  const user = await getSessionUser();
  if (!user) return undefined;
  const requestOrigin = getRequestOrigin(await headers());
  return getSetupChecklist(
    user.id,
    user.storeName,
    user.storeSlug,
    requestOrigin,
    user.activeStoreId,
  );
}

/** Required steps decide; a group with only recommended ones needs them all. */
export function isGroupComplete(group: SetupChecklistGroup) {
  const required = group.items.filter((item) => item.required);
  return (required.length ? required : group.items).every(
    (item) => item.complete,
  );
}
