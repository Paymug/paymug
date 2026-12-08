import { notFound } from "next/navigation";
import { getPlugin } from "@/lib/payment-plugins/registry";
import { ProviderSetup } from "../ProviderSetup";

export default async function PaymentProviderPage({
  params,
}: {
  params: Promise<{ provider: string }>;
}) {
  const plugin = getPlugin((await params).provider, "payment");
  if (!plugin) notFound();
  // The key resets setup status when moving between providers.
  return <ProviderSetup key={plugin.id} id={plugin.id} name={plugin.name} />;
}
