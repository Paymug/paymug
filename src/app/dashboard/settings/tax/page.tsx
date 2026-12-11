import { redirect } from "next/navigation";

// Tax now lives under Payments, per provider.
export default function TaxPage() {
  redirect("/dashboard/settings/payments/tax/stripe");
}
