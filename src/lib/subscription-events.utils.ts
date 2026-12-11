import type { FeatureRecord } from "./feature-records.types";
import type {
  SubscriptionEvent,
  SubscriptionEventType,
} from "./subscription-events.types";

/** Newest events win once a record has more than this. */
export const MAX_SUBSCRIPTION_EVENTS = 100;

type RecordData = FeatureRecord["data"];

const eventTypes = new Set<string>([
  "started",
  "trial_started",
  "activated",
  "payment",
  "payment_failed",
  "past_due",
  "paused",
  "resumed",
  "suspended",
  "cancel_scheduled",
  "cancelled",
  "expired",
  "status_changed",
]);

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function parseEvent(value: unknown): SubscriptionEvent | undefined {
  if (!value || typeof value !== "object") return undefined;
  const item = value as Record<string, unknown>;
  const type = text(item.type);
  const at = text(item.at);
  if (!type || !at || !eventTypes.has(type)) return undefined;
  const event: SubscriptionEvent = { type: type as SubscriptionEventType, at };
  if (typeof item.amount === "number" && Number.isFinite(item.amount)) {
    event.amount = item.amount;
  }
  const currency = text(item.currency);
  if (currency) event.currency = currency;
  const detail = text(item.detail);
  if (detail) event.detail = detail;
  return event;
}

/** The saved event list, or `undefined` for records from before it existed. */
export function readStoredSubscriptionEvents(
  data: RecordData,
): SubscriptionEvent[] | undefined {
  if (!Array.isArray(data.events)) return undefined;
  return data.events
    .map(parseEvent)
    .filter((event): event is SubscriptionEvent => Boolean(event));
}

function paypalPayments(data: RecordData): SubscriptionEvent[] {
  const history = Array.isArray(data.paypalPaymentHistory)
    ? data.paypalPaymentHistory
    : [];
  const events: SubscriptionEvent[] = [];
  for (const entry of history) {
    if (!entry || typeof entry !== "object") continue;
    const payment = entry as Record<string, unknown>;
    const at = text(payment.date);
    const amount = typeof payment.amount === "number" ? payment.amount : NaN;
    if (!at || !Number.isFinite(amount)) continue;
    events.push({
      type: "payment",
      at,
      amount: Math.round(amount * 100),
      currency: text(payment.currency) || text(data.currency),
    });
  }
  return events;
}

/** PayPal reports a payment in its history and as the latest payment. */
function hasPaymentAt(events: SubscriptionEvent[], at: string): boolean {
  return events.some((event) => event.type === "payment" && event.at === at);
}

function lastPayment(data: RecordData): SubscriptionEvent | undefined {
  const at = text(data.lastPaymentAt);
  if (!at) return undefined;
  // PayPal saves this amount as text, e.g. "4.00".
  const raw = data.lastPaymentAmount;
  const amount =
    typeof raw === "number" || (typeof raw === "string" && raw.trim())
      ? Number(raw)
      : NaN;
  return {
    type: "payment",
    at,
    ...(Number.isFinite(amount) ? { amount: Math.round(amount * 100) } : {}),
    currency: text(data.lastPaymentCurrency) || text(data.currency),
  };
}

/**
 * What can be worked out about an older record that has no saved event list.
 * PayPal kept a payment history; the others kept only the latest payment.
 */
export function legacySubscriptionEvents(
  data: RecordData,
  record?: Pick<FeatureRecord, "status" | "updatedAt">,
): SubscriptionEvent[] {
  const events = paypalPayments(data);
  const activatedAt = text(data.activatedAt);
  if (activatedAt) events.push({ type: "activated", at: activatedAt });
  if (record?.status === "approval_cancelled") {
    events.push({
      type: "cancelled",
      at: record.updatedAt,
      detail: "Not approved",
    });
  }
  const latest = lastPayment(data);
  if (latest && !hasPaymentAt(events, latest.at)) events.push(latest);
  const failedAt = text(data.lastPaymentFailedAt);
  if (failedAt) events.push({ type: "payment_failed", at: failedAt });
  const cancelledAt = text(data.cancelledAt);
  const expiredAt = text(data.expiredAt);
  if (cancelledAt) {
    events.push({
      type: "cancelled",
      at: cancelledAt,
      detail: text(data.cancelledBy),
    });
  } else if (expiredAt) {
    events.push({ type: "expired", at: expiredAt });
  }
  return events;
}

function statusEventType(
  from: string,
  to: string,
): SubscriptionEventType | undefined {
  if (to === "trialing") return "trial_started";
  if (to === "active") {
    return ["paused", "suspended", "past_due"].includes(from)
      ? "resumed"
      : "activated";
  }
  if (to === "paused") return "paused";
  if (to === "suspended") return "suspended";
  if (to === "past_due") return "past_due";
  if (to === "cancelled" || to === "approval_cancelled") return "cancelled";
  if (to === "expired") return "expired";
  return undefined;
}

/** Everything the change from `previous` to the next status and data adds. */
export function diffSubscriptionEvents(input: {
  previous: Pick<FeatureRecord, "status" | "data">;
  nextStatus: string;
  nextData: RecordData;
  now: string;
}): SubscriptionEvent[] {
  const { previous, nextStatus, nextData, now } = input;
  const events: SubscriptionEvent[] = [];

  if (nextStatus !== previous.status) {
    const type = statusEventType(previous.status, nextStatus);
    if (type === "cancelled" || type === "expired") {
      events.push({
        type,
        at: text(nextData.cancelledAt) || text(nextData.expiredAt) || now,
        detail:
          nextStatus === "approval_cancelled"
            ? "Not approved"
            : text(nextData.cancelledBy),
      });
    } else if (type) {
      events.push({ type, at: now });
    } else if (nextStatus !== "approval_pending") {
      events.push({
        type: "status_changed",
        at: now,
        detail: nextStatus.replaceAll("_", " "),
      });
    }
  }

  const before = new Set(
    paypalPayments(previous.data).map((event) => `${event.at}|${event.amount}`),
  );
  for (const event of paypalPayments(nextData)) {
    if (!before.has(`${event.at}|${event.amount}`)) events.push(event);
  }

  const latest = lastPayment(nextData);
  if (
    latest &&
    !hasPaymentAt(events, latest.at) &&
    (text(previous.data.lastPaymentAt) !== latest.at ||
      text(previous.data.lastPaymentId) !== text(nextData.lastPaymentId))
  ) {
    events.push(latest);
  }

  const failedAt = text(nextData.lastPaymentFailedAt);
  if (failedAt && failedAt !== text(previous.data.lastPaymentFailedAt)) {
    events.push({ type: "payment_failed", at: failedAt });
  }

  if (nextData.cancelAtPeriodEnd === true && previous.data.cancelAtPeriodEnd !== true) {
    events.push({ type: "cancel_scheduled", at: now });
  }
  return events;
}

/**
 * The event list to save with a subscription change: what was saved before,
 * or what an older record allows us to work out, plus what this change adds.
 * Returns `undefined` when there is nothing to save.
 */
export function nextSubscriptionEvents(input: {
  previous: Pick<FeatureRecord, "status" | "data">;
  nextStatus: string;
  nextData: RecordData;
  now: string;
}): SubscriptionEvent[] | undefined {
  const stored = readStoredSubscriptionEvents(input.previous.data);
  const added = diffSubscriptionEvents(input);
  if (!stored && !added.length) return undefined;
  const base = stored ?? legacySubscriptionEvents(input.previous.data);
  return [...base, ...added].slice(-MAX_SUBSCRIPTION_EVENTS);
}

/** Events to show: the saved list, or a best guess for older records. */
export function subscriptionEventsForDisplay(
  record: Pick<FeatureRecord, "createdAt" | "data" | "status" | "updatedAt">,
): SubscriptionEvent[] {
  const events = [
    { type: "started", at: record.createdAt } as SubscriptionEvent,
    ...(readStoredSubscriptionEvents(record.data) ??
      legacySubscriptionEvents(record.data, record)),
  ];
  return events.sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );
}
