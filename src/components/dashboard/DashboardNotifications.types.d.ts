import type { NotificationRecord } from "@/lib/notifications.types";

export interface DashboardNotificationsProps {
  initialNotifications: NotificationRecord[];
  initialHasUnread: boolean;
  initialUnreadCount?: number;
  buttonClassName?: string;
  /** Set outside the dashboard; the dashboard uses its own switch. */
  mode?: import("@/lib/types").PayPalMode;
}

export interface DashboardTopbarProps extends DashboardNotificationsProps {}
