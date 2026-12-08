import { formatInTimeZone } from "@/lib/timezone";
import type { CustomerPortalPurchase } from "@/lib/customer-portal.types";
import { stripSandboxPrefix } from "@/lib/store-mode.utils";

export function getCustomerStatusClass(status: string): string {
  const normalized = status.toLowerCase();
  if (
    ["paid", "active", "invited", "existing", "completed"].includes(
      normalized
    )
  ) {
    return "bg-emerald-50/35 text-emerald-700/80";
  }
  if (
    ["failed", "refunded", "revoked", "cancelled", "expired"].includes(
      normalized
    )
  ) {
    return "bg-red-50/35 text-red-700/80";
  }
  return "bg-amber-50/35 text-amber-700/80";
}

export function formatCustomerPortalDateTime(
  value: string,
  timeZone: string,
): string {
  return formatInTimeZone(value, timeZone, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function getCustomerPaymentReference(
  purchase: CustomerPortalPurchase,
): string {
  return (
    purchase.paypalCaptureId ||
    purchase.paypalOrderId ||
    purchase.stripePaymentIntentId ||
    purchase.stripeCheckoutSessionId ||
    purchase.id
  );
}

export function isCustomerPortalNavItemActive(
  pathname: string,
  href: string,
): boolean {
  return stripSandboxPrefix(pathname) === href;
}
