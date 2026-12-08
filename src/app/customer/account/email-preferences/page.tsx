import { redirect } from "next/navigation";
import { getCustomerSession } from "@/lib/customer-auth";
import { listCustomerStoreEmailPreferences } from "@/lib/customer-email-preferences";
import { CustomerEmailPreferences } from "./CustomerEmailPreferences";
import { modePath } from "@/lib/store-mode.utils";
import { getRequestMode } from "@/lib/request-mode";

export default async function CustomerEmailPreferencesPage() {
  const mode = await getRequestMode();
  const customer = await getCustomerSession();
  if (!customer) {
    redirect(
      modePath(
        mode,
        "/customer/login?next=%2Fcustomer%2Faccount%2Femail-preferences",
      ),
    );
  }
  const preferences = await listCustomerStoreEmailPreferences(
    customer.email,
    mode,
  );
  return <CustomerEmailPreferences initialPreferences={preferences} />;
}
