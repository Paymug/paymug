import { redirect } from "next/navigation";
import { getCustomerSession } from "@/lib/customer-auth";
import { CustomerPasswordSettings } from "./CustomerPasswordSettings";
import { modePath } from "@/lib/store-mode.utils";
import { getRequestMode } from "@/lib/request-mode";

export default async function CustomerAccountPasswordPage() {
  const customer = await getCustomerSession();
  if (!customer) redirect(modePath(await getRequestMode(), "/customer/login"));
  return <CustomerPasswordSettings hasPassword={customer.hasPassword} />;
}
