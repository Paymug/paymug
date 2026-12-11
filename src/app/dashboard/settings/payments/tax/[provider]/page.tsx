import { notFound } from "next/navigation";
import { getPlugin } from "@/lib/payment-plugins/registry";
import { TaxSettings } from "../TaxSettings";

export default async function TaxProviderPage({
  params,
}: {
  params: Promise<{ provider: string }>;
}) {
  const { provider } = await params;
  // Stripe is the only provider with tax collection so far.
  if (provider !== "stripe" || !getPlugin(provider, "payment")) notFound();
  return <TaxSettings />;
}
