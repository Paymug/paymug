import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { SetupGroupCard } from "./SetupGroupCard";
import { loadSetupChecklist } from "./setup-page.utils";

export default async function SetupPage() {
  const checklist = await loadSetupChecklist();
  if (!checklist) return null;

  return (
    <>
      <SectionHeader
        eyebrow="Store setup"
        title={
          checklist.progress === 100
            ? "Your store is ready to go"
            : "Get your store ready to sell"
        }
        description="Complete the required steps below for payments, subscriptions, customer email, and a secure production deployment."
      />
      <div className="space-y-8">
        {checklist.groups.map((group) => (
          <SetupGroupCard key={group.id} group={group} />
        ))}
      </div>
    </>
  );
}
