import { SectionLayout } from "@/components/dashboard/SectionLayout";
import { getSessionUser } from "@/lib/auth";
import { isPluginReady } from "@/lib/payment-plugins/host";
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
      const [sandbox, live] = await Promise.all([
        isPluginReady(id, "sandbox", user.activeStoreId, "payment"),
        isPluginReady(id, "live", user.activeStoreId, "payment"),
      ]);
      return { href: `${base}/${id}`, label: name, complete: sandbox && live };
    }),
  );

  return (
    <SectionLayout
      label="Payment settings"
      generalHref={base}
      currencyHref={`${base}/currency`}
      items={items}
    >
      {children}
    </SectionLayout>
  );
}
