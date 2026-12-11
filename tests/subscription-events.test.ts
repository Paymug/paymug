import assert from "node:assert/strict";
import test from "node:test";
import {
  diffSubscriptionEvents,
  nextSubscriptionEvents,
  subscriptionEventsForDisplay,
} from "../src/lib/subscription-events.utils";

const now = "2026-12-10T10:00:00.000Z";
const paid = {
  lastPaymentAt: "2026-12-01T00:00:00.000Z",
  lastPaymentAmount: 9,
  lastPaymentCurrency: "USD",
};

test("status changes become events", () => {
  const types = (from: string, to: string) =>
    diffSubscriptionEvents({
      previous: { status: from, data: {} },
      nextStatus: to,
      nextData: {},
      now,
    }).map((event) => event.type);
  assert.deepEqual(types("approval_pending", "active"), ["activated"]);
  assert.deepEqual(types("active", "paused"), ["paused"]);
  assert.deepEqual(types("paused", "active"), ["resumed"]);
  assert.deepEqual(types("active", "cancelled"), ["cancelled"]);
});

test("stripe and plugin payments and failures are logged once", () => {
  const first = diffSubscriptionEvents({
    previous: { status: "active", data: {} },
    nextStatus: "active",
    nextData: paid,
    now,
  });
  assert.deepEqual(first, [
    { type: "payment", at: paid.lastPaymentAt, amount: 900, currency: "USD" },
  ]);
  const again = diffSubscriptionEvents({
    previous: { status: "active", data: paid },
    nextStatus: "active",
    nextData: paid,
    now,
  });
  assert.deepEqual(again, []);
  const failed = diffSubscriptionEvents({
    previous: { status: "active", data: {} },
    nextStatus: "past_due",
    nextData: { lastPaymentFailedAt: "2026-12-05T00:00:00.000Z" },
    now,
  });
  assert.deepEqual(failed.map((event) => event.type), ["past_due", "payment_failed"]);
});

test("paypal history adds only new payments", () => {
  const history = [{ date: "2026-11-01T00:00:00.000Z", amount: 5, currency: "USD" }];
  const events = diffSubscriptionEvents({
    previous: { status: "active", data: { paypalPaymentHistory: history } },
    nextStatus: "active",
    nextData: {
      paypalPaymentHistory: [
        ...history,
        { date: "2026-12-01T00:00:00.000Z", amount: 5, currency: "USD" },
      ],
    },
    now,
  });
  assert.equal(events.length, 1);
  assert.equal(events[0].at, "2026-12-01T00:00:00.000Z");
});

test("old records are backfilled once, then extended", () => {
  const previous = {
    status: "active",
    data: {
      paypalPaymentHistory: [
        { date: "2026-11-01T00:00:00.000Z", amount: 5, currency: "USD" },
      ],
    },
  };
  const next = nextSubscriptionEvents({
    previous,
    nextStatus: "paused",
    nextData: previous.data,
    now,
  });
  assert.deepEqual(next?.map((event) => event.type), ["payment", "paused"]);
  assert.equal(
    nextSubscriptionEvents({
      previous,
      nextStatus: "active",
      nextData: previous.data,
      now,
    }),
    undefined,
  );
});

test("display lists newest first and falls back for old records", () => {
  const events = subscriptionEventsForDisplay({
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-11-02T00:00:00.000Z",
    status: "active",
    data: { lastPaymentFailedAt: "2026-11-01T00:00:00.000Z" },
  });
  assert.deepEqual(events.map((event) => event.type), ["payment_failed", "started"]);
});

test("old records show activation, text amounts and not approved", () => {
  const free = subscriptionEventsForDisplay({
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    status: "active",
    data: { activatedAt: "2026-10-01T00:00:01.000Z" },
  });
  assert.deepEqual(free.map((event) => event.type), ["activated", "started"]);
  const paypal = subscriptionEventsForDisplay({
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-02T00:00:00.000Z",
    status: "active",
    data: { lastPaymentAt: "2026-10-02T00:00:00.000Z", lastPaymentAmount: "4.00", lastPaymentCurrency: "USD" },
  });
  assert.equal(paypal[0].amount, 400);
  const rejected = subscriptionEventsForDisplay({
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-03T00:00:00.000Z",
    status: "approval_cancelled",
    data: {},
  });
  assert.equal(rejected[0].detail, "Not approved");
});

test("manual transfer payments count as payments", () => {
  const events = diffSubscriptionEvents({
    previous: { status: "approval_pending", data: {} },
    nextStatus: "active",
    nextData: { lastPaymentAt: now, lastPaymentAmount: 25.5, lastPaymentCurrency: "USD" },
    now,
  });
  assert.deepEqual(events.map((event) => event.type), ["activated", "payment"]);
});

test("a paypal payment is not listed twice", () => {
  const payment = { date: "2026-12-01T00:00:00.000Z", amount: 4, currency: "USD" };
  const data = {
    paypalPaymentHistory: [payment],
    lastPaymentAt: payment.date,
    lastPaymentAmount: "4.00",
    lastPaymentCurrency: "USD",
  };
  const shown = subscriptionEventsForDisplay({
    createdAt: "2026-11-30T00:00:00.000Z",
    updatedAt: payment.date,
    status: "active",
    data,
  });
  assert.deepEqual(shown.map((event) => event.type), ["payment", "started"]);
  const added = diffSubscriptionEvents({
    previous: { status: "active", data: {} },
    nextStatus: "active",
    nextData: data,
    now,
  });
  assert.equal(added.length, 1);
});
