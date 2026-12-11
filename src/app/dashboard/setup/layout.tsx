import { DatabaseImportIcon } from "@hugeicons/core-free-icons";
import { SectionLayout } from "@/components/dashboard/SectionLayout";
import { isGroupComplete, loadSetupChecklist } from "./setup-page.utils";

export default async function SetupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const checklist = await loadSetupChecklist();
  if (!checklist) return null;
  const items = [
    ...checklist.groups.map((group) => ({
      href: `/dashboard/setup/${group.id}`,
      label: group.title,
      complete: isGroupComplete(group),
    })),
    {
      href: "/dashboard/setup/migrate",
      label: "Migrate",
      icon: DatabaseImportIcon,
    },
  ];

  return (
    <SectionLayout
      label="Setup sections"
      generalHref="/dashboard/setup"
      items={items}
    >
      {children}
    </SectionLayout>
  );
}
