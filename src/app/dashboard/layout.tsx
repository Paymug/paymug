import { Suspense } from "react";
import { ForgetOnSave } from "@/components/ForgetOnSave";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { DashboardNav } from "@/components/DashboardNav";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { DashboardShellSkeleton } from "@/components/dashboard/DashboardSkeleton";
import { DashboardTopbar } from "@/components/dashboard/DashboardTopbar";
import { getSessionUser, getSessionUserId } from "@/lib/auth";
import {
  databaseUserExists,
  getPendingDatabaseMigrations,
} from "@/lib/initial-setup";
import { PendingMigrationNotice } from "@/components/dashboard/PendingMigrationNotice";
import {
  countUnreadNotifications,
  listNotifications,
} from "@/lib/notifications";
import { getPayPalEnvironmentState } from "@/lib/paypal-environment";
import { getRequestOrigin } from "@/lib/request-origin.utils";
import { getSetupChecklist } from "@/lib/setup-checklist";
import { getActiveStoreForUser, getPrimaryStore, listStoresByUser } from "@/lib/stores";
import { getStorefrontBasePath } from "@/lib/storefront-paths";
import { getAppLicenseStatus } from "@/lib/app-license";
import { getTablePreferences } from "@/lib/table-preferences";
import { TablePreferencesProvider } from "@/components/dashboard/data-table/TablePreferencesProvider";
import { TimeZoneProvider } from "@/components/dashboard/TimeZoneProvider";
import { DashboardProFeatureGate } from "@/components/dashboard/DashboardProFeatureGate";

/** Shows the dashboard frame at once while the account and store load. */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardShellSkeleton />}>
      <DashboardFrame>{children}</DashboardFrame>
    </Suspense>
  );
}

async function DashboardFrame({ children }: { children: React.ReactNode }) {
  // Checked first with raw SQL: queries against an outdated schema would fail.
  const pendingMigrations = await getPendingDatabaseMigrations().catch(
    () => [],
  );
  if (pendingMigrations.length > 0) {
    const userId = await getSessionUserId();
    return (
      <PendingMigrationNotice
        pending={pendingMigrations}
        signedIn={Boolean(userId && (await databaseUserExists(userId)))}
      />
    );
  }
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const store = await getActiveStoreForUser(user.id, user.activeStoreId, user.environment);
  if (!store) redirect("/setup/store");
  const stores = await listStoresByUser(user.id, user.environment);
  const storeUrl =
    getStorefrontBasePath(
      store,
      await getPrimaryStore(user.environment),
      user.environment,
    ) || "/";
  const requestOrigin = getRequestOrigin(await headers());
  const [
    environmentState,
    notifications,
    unreadCount,
    setupChecklist,
    license,
    tablePreferences,
  ] =
    await Promise.all([
      getPayPalEnvironmentState(
        user.id,
        user.environment,
        user.activeStoreId
      ),
      listNotifications(user.id, 12, user.environment),
      countUnreadNotifications(user.id, user.environment),
      getSetupChecklist(
        user.id,
        user.storeName,
        user.storeSlug,
        requestOrigin,
        user.activeStoreId,
        user.environment
      ),
      getAppLicenseStatus(),
      getTablePreferences(user.id),
    ]);
  return (
    <TimeZoneProvider timeZone={user.timezone}>
    <DashboardShell
      nav={
        <DashboardNav
          storeName={user.storeName}
          storeUrl={storeUrl}
          stores={stores}
          activeStoreId={user.activeStoreId}
          userName={user.name}
          environment={environmentState.active}
          environmentAvailability={environmentState.availability}
          setupProgress={setupChecklist.progress}
          affiliatesEnabled={store.affiliatesEnabled}
          emailCampaignsEnabled={store.emailCampaignsEnabled}
          analyticsEnabled={store.analyticsEnabled}
        />
      }
      topbar={
        <DashboardTopbar
          initialNotifications={notifications}
          initialHasUnread={unreadCount > 0}
          initialUnreadCount={unreadCount}
        />
      }
    >
      <main className="relative row-start-3 min-w-0 overflow-x-clip px-4 pb-7 [&_a]:cursor-pointer [&_button]:cursor-pointer sm:px-8 lg:col-start-2 lg:row-start-2 lg:px-10 lg:pb-10">
        <DashboardProFeatureGate license={license}>
          <ForgetOnSave />
          <TablePreferencesProvider preferences={tablePreferences}>
            {children}
          </TablePreferencesProvider>
        </DashboardProFeatureGate>
      </main>
    </DashboardShell>
    </TimeZoneProvider>
  );
}
