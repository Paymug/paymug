import {
  Settings02Icon,
  Rocket01Icon,
  Store01Icon,
} from "@hugeicons/core-free-icons";
import { SectionLayout } from "@/components/dashboard/SectionLayout";

const base = "/dashboard/settings";

const items = [
  { href: base, label: "Profile", icon: Settings02Icon },
  { href: `${base}/growth`, label: "Growth", icon: Rocket01Icon },
  { href: `${base}/status`, label: "Store status", icon: Store01Icon },
];

export default function SettingsSectionsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SectionLayout label="Settings" items={items}>
      {children}
    </SectionLayout>
  );
}
