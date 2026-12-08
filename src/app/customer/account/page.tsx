import { redirect } from 'next/navigation';
import { getCustomerSession } from '@/lib/customer-auth';
import { CustomerProfileDetails } from './CustomerProfileDetails';
import { modePath } from "@/lib/store-mode.utils";
import { getRequestMode } from "@/lib/request-mode";

export default async function CustomerAccountPage() {
  const customer = await getCustomerSession();
  if (!customer) redirect(modePath(await getRequestMode(), "/customer/login"));
  return <CustomerProfileDetails customer={customer} />;
}
