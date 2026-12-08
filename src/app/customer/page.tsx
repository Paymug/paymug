import { redirect } from "next/navigation";
import { getCustomerSession } from "@/lib/customer-auth";
import { getCustomerPortalData } from "@/lib/customer-portal";
import { CustomerAnalyticsIdentity } from "./CustomerAnalyticsIdentity";
import { StoreTestModeRibbon } from "@/components/StoreTestModeRibbon";
import { CustomerPortalView } from "./CustomerPortalView";
import { getRequestMode } from "@/lib/request-mode";
import { modePath } from "@/lib/store-mode.utils";

export default async function CustomerPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ env?: string }>;
}) {
  // `/sandbox/customer` shows test purchases. Older links used `?env=test`.
  if ((await searchParams).env === "test") redirect("/sandbox/customer");
  const environment = await getRequestMode();
  const customer = await getCustomerSession();
  if (!customer) redirect(modePath(environment, "/customer/login"));
  const portal = await getCustomerPortalData(customer.email, environment);

  return (
    <>
      {environment === "sandbox" && <StoreTestModeRibbon />}
      <CustomerAnalyticsIdentity />
      <CustomerPortalView
        customer={customer}
        portal={portal}
        mode={environment}
      />
    </>
  );
}
