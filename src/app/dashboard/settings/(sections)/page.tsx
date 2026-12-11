import { getSessionUser } from "@/lib/auth";
import { GeneralSettingsForm } from "@/components/dashboard/GeneralSettingsForm";
import { getTimeZoneOptions } from "@/lib/timezone";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) return null;

  return (
    <>
      <h1 className="sr-only">Settings</h1>
      <p className="py-6 text-sm leading-relaxed text-[#74748f]">
        Update your account profile.
      </p>
      <GeneralSettingsForm
        name={user.name}
        email={user.email}
        memberSince={user.createdAt.slice(0, 10)}
        timezone={user.timezone}
        timezoneOptions={getTimeZoneOptions()}
      />
    </>
  );
}
