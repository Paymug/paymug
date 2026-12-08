import { getSessionUser } from "@/lib/auth";
import { hasProFeature } from "@/lib/app-license";
import { GeneralSettingsForm } from "@/components/dashboard/GeneralSettingsForm";
import { GrowthSettingsForm } from "@/components/dashboard/GrowthSettingsForm";
import { StoreStatusSettings } from "@/components/dashboard/StoreStatusSettings";
import { getTimeZoneOptions } from "@/lib/timezone";
import { getStoreById } from "@/lib/stores";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;
  const [affiliatesUnlocked, emailCampaignsUnlocked] = await Promise.all([
    hasProFeature("affiliates"),
    hasProFeature("email_campaigns"),
  ]);

  return (
    <div className="mx-auto w-full max-w-xl pb-12">
      <h1 className="sr-only">Settings</h1>
      <p className="mx-auto max-w-2xl py-6 text-center text-sm leading-relaxed text-[#74748f]">
          Update your account profile and choose the growth tools available for
          your active store.
        </p>

      <GeneralSettingsForm
        name={user.name}
        email={user.email}
        memberSince={user.createdAt.slice(0, 10)}
        timezone={user.timezone}
        timezoneOptions={getTimeZoneOptions()}
      />
      <GrowthSettingsForm
        storeId={store.id}
        initialAffiliatesEnabled={store.affiliatesEnabled}
        initialAffiliateCommissionType={store.affiliateCommissionType}
        initialAffiliateCommissionValue={store.affiliateCommissionValue}
        initialAffiliateCommissionDuration={store.affiliateCommissionDuration}
        initialAffiliateAttributionModel={store.affiliateAttributionModel}
        initialEmailCampaignsEnabled={store.emailCampaignsEnabled}
        initialAnalyticsEnabled={store.analyticsEnabled}
        initialDisplayPurchasesEnabled={store.displayPurchasesEnabled}
        initialAbandonmentPopupEnabled={store.abandonmentPopupEnabled}
        initialAbandonmentQuestion={store.abandonmentQuestion || ""}
        initialAbandonmentOptions={store.abandonmentOptions}
        affiliatesUnlocked={affiliatesUnlocked}
        emailCampaignsUnlocked={emailCampaignsUnlocked}
      />
      <StoreStatusSettings storeId={store.id} storeName={store.name} />
    </div>
  );
}
