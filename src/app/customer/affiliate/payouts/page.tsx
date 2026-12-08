import { redirect } from "next/navigation";
import { getCustomerAffiliatePortalData } from "@/lib/customer-affiliate-portal";
import { getCustomerSession } from "@/lib/customer-auth";
import { CustomerAffiliatePayoutsPortal } from "../CustomerAffiliatePayoutsPortal";
import { modePath } from "@/lib/store-mode.utils";
import { getRequestMode } from "@/lib/request-mode";

export default async function CustomerAffiliatePayoutsPage() {
  const mode = await getRequestMode();
  const customer = await getCustomerSession();
  if (!customer) redirect(modePath(mode, "/customer/login"));
  const data = await getCustomerAffiliatePortalData(customer.email, mode);
  if (!data.programs.length) redirect(modePath(mode, "/customer"));
  return <CustomerAffiliatePayoutsPortal customer={customer} data={data} />;
}
