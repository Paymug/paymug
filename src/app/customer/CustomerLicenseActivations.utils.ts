import type { LicenseAuthorityActivation } from "@/lib/app-license.types";
import type { CustomerLicenseActivationResponse } from "./CustomerLicenseActivations.types";
import { pagePath } from "@/lib/store-mode.utils";

export async function deleteCustomerLicenseActivation(
  orderId: string,
  instanceId: string,
  environment: "live" | "sandbox" = "live",
): Promise<LicenseAuthorityActivation[]> {
  const response = await fetch(
    pagePath(`/api/customer/orders/${encodeURIComponent(orderId)}/license-activations/${encodeURIComponent(instanceId)}${environment === "sandbox" ? "?env=test" : ""}`),
    { method: "DELETE" },
  );
  const data = (await response.json()) as CustomerLicenseActivationResponse;
  if (!response.ok || !data.activations) {
    throw new Error(data.error || "Could not remove device");
  }
  return data.activations;
}
