import { formatInTimeZone } from "@/lib/timezone";
import type { NotificationRecord, NotificationType } from "@/lib/notifications.types";

export function formatNotificationAge(createdAt: string, timeZone: string) {
  const elapsed = Date.now() - new Date(createdAt).getTime();
  const minutes = Math.max(0, Math.floor(elapsed / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatInTimeZone(createdAt, timeZone, {
    month: "short",
    day: "numeric",
  });
}

export function getNotificationAccentClass(type: NotificationType) {
  if (
    type === "payment_failed" ||
    type === "payment_refunded" ||
    type === "payment_issue"
  ) {
    return "bg-[#f14e76]";
  }
  if (
    type === "payment_received" ||
    type === "order_completed" ||
    type === "subscription_renewed" ||
    type === "subscription_created"
  ) {
    return "bg-[#27a56d]";
  }
  if (type === "affiliate_applied" || type === "subscription_trial_started") return "bg-[#e6932f]";
  return "bg-accent";
}

export async function markNotificationsRead(mode?: "sandbox" | "live") {
  const query = mode ? `?mode=${mode}` : "";
  const response = await fetch(`/api/notifications${query}`, {
    method: "PATCH",
  });
  return response.ok;
}

export async function fetchNotificationsPage(cursor?: string) {
  const query = new URLSearchParams({ limit: "20" });
  if (cursor) query.set("cursor", cursor);
  const response = await fetch(`/api/notifications?${query}`);
  if (!response.ok) throw new Error("Failed to load notifications");
  return (await response.json()) as {
    items: NotificationRecord[];
    nextCursor?: string;
  };
}
