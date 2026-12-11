import { CreditCardIcon, Invoice01Icon } from "@hugeicons/core-free-icons";
import { SectionLayout } from "@/components/dashboard/SectionLayout";
import { getSessionUser } from "@/lib/auth";
import { getPluginProgress, isPluginReady } from "@/lib/payment-plugins/host";
import { listPlugins } from "@/lib/payment-plugins/registry";

const base = "/dashboard/settings/payments";

export default async function PaymentsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  // Completed means ready for both test and real payments.
  const items = await Promise.all(
    listPlugins("payment").map(async ({ id, name }) => {
      const [sandbox, live, progress] = await Promise.all([
        isPluginReady(id, "sandbox", user.activeStoreId, "payment"),
        isPluginReady(id, "live", user.activeStoreId, "payment"),
        getPluginProgress(id, user.activeStoreId, "payment"),
      ]);
      return {
        href: `${base}/${id}`,
        label: name,
        complete: sandbox && live,
        progress,
      };
    }),
  );

  // Tax is collected through a provider, so it lists providers that offer it.
  const taxItems = items
    .filter((item) => item.href === `${base}/stripe`)
    .map((item) => ({
      ...item,
      href: `${base}/tax/stripe`,
    }));
  const groups = [
    { id: "providers", label: "Providers", icon: CreditCardIcon, items },
    ...(taxItems.length
      ? [{ id: "tax", label: "Tax", icon: Invoice01Icon, items: taxItems }]
      : []),
  ];

  return (
    <SectionLayout
      label="Payment settings"
      generalHref={base}
      currencyHref={`${base}/currency`}
      groups={groups}
    >
      {children}
    </SectionLayout>
  );
}
