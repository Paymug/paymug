import { notFound } from "next/navigation";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { SetupGroupCard } from "../SetupGroupCard";
import { loadSetupChecklist } from "../setup-page.utils";

export default async function SetupGroupPage({
  params,
}: {
  params: Promise<{ group: string }>;
}) {
  const { group: id } = await params;
  const checklist = await loadSetupChecklist();
  if (!checklist) return null;
  const group = checklist.groups.find((item) => item.id === id);
  if (!group) notFound();

  return (
    <>
      <SectionHeader
        eyebrow="Store setup"
        title={group.title}
        description={group.description}
      />
      <SetupGroupCard group={group} heading={false} />
    </>
  );
}
