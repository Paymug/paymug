import { getSessionUser } from "@/lib/auth";
import { hasProFeature } from "@/lib/app-license";
import { GrowthSettingsForm } from "@/components/dashboard/GrowthSettingsForm";
import { getStoreById } from "@/lib/stores";

export default async function GrowthSettingsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;
  const [affiliatesUnlocked, emailCampaignsUnlocked] = await Promise.all([
    hasProFeature("affiliates"),
    hasProFeature("email_campaigns"),
  ]);

  return (
    <>
      <h1 className="sr-only">Growth</h1>
      <p className="py-6 text-sm leading-relaxed text-[#74748f]">
        Choose the growth tools available for your active store.
      </p>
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
    </>
  );
}
