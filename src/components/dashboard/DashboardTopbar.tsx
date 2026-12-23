"use client";
import { usePathname } from "next/navigation";
import { DashboardNotifications } from "./DashboardNotifications";
import { getDashboardTopbarTitle } from "./dashboard-topbar.utils";
import type { DashboardTopbarProps } from "./DashboardNotifications.types";

export function DashboardTopbar({
  initialNotifications,
  initialHasUnread,
  initialUnreadCount,
}: DashboardTopbarProps) {
  const pathname = usePathname();
  const title = getDashboardTopbarTitle(pathname);

  return (
    <header className="row-start-2 flex min-w-0 items-center justify-between gap-4 px-4 py-4 sm:px-8 lg:col-start-2 lg:row-start-1 lg:px-10 lg:py-0">
      <h1 className="text-2xl font-medium tracking-[-0.035em] text-[#333]">
        {title}
      </h1>
      <div className="flex items-center gap-2">
        <DashboardNotifications
          initialNotifications={initialNotifications}
          initialHasUnread={initialHasUnread}
          initialUnreadCount={initialUnreadCount}
        />
      </div>
    </header>
  );
}
