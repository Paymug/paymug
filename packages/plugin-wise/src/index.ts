import { createVerify } from "node:crypto";
import {
  definePaymentProvider,
  parseReminderDays,
  REMINDER_DAYS_FIELD,
  WebhookSignatureError,
  type PaymentMode,
  type PluginSettingField,
} from "@paymug/plugin-sdk";
import { WISE_PUBLIC_KEYS } from "./keys";
import type { WiseBalanceEvent, WiseStatement } from "./types";

const API_BASE: Record<PaymentMode, string> = {
  sandbox: "https://api.wise-sandbox.com/2026Q4",
  live: "https://api.wise.com/2026Q4",
};

const FIELDS: PluginSettingField[] = [
  { key: "accountHolder", label: "Account holder", required: true },
  {
    key: "currency",
    label: "Account currency",
    required: true,
    placeholder: "USD",
    help: "Only products priced in this currency can be paid this way.",
  },
  {
    key: "accountNumber",
    label: "Account number or IBAN",
    required: true,
  },
  { key: "bankCode", label: "SWIFT, routing or sort code" },
  { key: "bankName", label: "Bank name" },
  { key: "bankAddress", label: "Bank address" },
  { key: "note", label: "Note to buyer" },
];

/** Shown to the buyer, in this order. */
const BUYER_FIELDS = FIELDS.filter((field) => field.key !== "currency");

const tokenName = (mode: PaymentMode) =>
  `WISE_${mode.toUpperCase()}_API_TOKEN`;

function envFor(mode: PaymentMode) {
  // Bank details are enough to sell; the token only confirms payments for us.
  return { required: [], webhook: [tokenName(mode)] };
}

function isSignedByWise(body: string, signature: string | null, mode: PaymentMode) {
  if (!signature) return false;
  return createVerify("RSA-SHA256")
    .update(body, "utf8")
    .verify(WISE_PUBLIC_KEYS[mode], signature, "base64");
}

export default definePaymentProvider({
  id: "wise",
  name: "Wise",
  env: { sandbox: envFor("sandbox"), live: envFor("live") },
  allowedHosts: ["api.wise.com", "api.wise-sandbox.com"],
  settings: [...FIELDS, REMINDER_DAYS_FIELD],
  setupSteps: [
    "Optional: skip these steps and use Mark as paid in Orders after the money arrives.",
    "For automatic confirmation, create an API token in Wise and add it to the environment variable above.",
    "Subscribe the webhook URL to balance update events (balances#update, version 4.0.0) for your Wise profile.",
  ],

  transfer: {
    unavailable(settings, { currency }) {
      const accepted = settings.currency?.toUpperCase();
      return currency === accepted
        ? undefined
        : `Wise transfers are only accepted in ${accepted}`;
    },
    details(settings) {
      return BUYER_FIELDS.filter((field) => settings[field.key]).map(
        (field) => ({ label: field.label, value: settings[field.key] }),
      );
    },
    renewals: {
      reminderDays: (settings) => parseReminderDays(settings.reminderDays),
    },
  },

  /**
   * The webhook does not carry the payer's reference, so it only tells us to
   * read the account statement around that moment.
   */
  async parseWebhook(context, request) {
    const body = await request.text();
    const signature = request.headers.get("x-signature-sha256");
    if (!isSignedByWise(body, signature, context.mode)) {
      throw new WebhookSignatureError("Invalid Wise signature");
    }
    if (request.headers.get("x-test-notification") === "true") return null;
    const { event_type, data } = JSON.parse(body) as WiseBalanceEvent;
    if (event_type !== "balances#update" || data?.transaction_type !== "credit") {
      return null;
    }
    const profileId = Number(data.resource?.profile_id);
    const balanceId = Number(data.balance_id);
    const occurredAt = Date.parse(data.occurred_at || "");
    if (!profileId || !balanceId || !data.currency || !occurredAt) {
      throw new Error("Invalid Wise balance event");
    }
    const hour = 60 * 60 * 1000;
    const query = new URLSearchParams({
      currency: data.currency,
      intervalStart: new Date(occurredAt - hour).toISOString(),
      intervalEnd: new Date(occurredAt + hour).toISOString(),
      type: "COMPACT",
    });
    const response = await context.fetch(
      `${API_BASE[context.mode]}/profiles/${profileId}/balance-statements/${balanceId}/statement.json?${query}`,
      {
        headers: {
          Authorization: `Bearer ${context.env[tokenName(context.mode)]}`,
        },
      },
    );
    if (!response.ok) {
      console.error("Wise statement request failed", response.status);
      throw new Error(`Could not read the Wise statement (${response.status})`);
    }
    const statement = (await response.json()) as WiseStatement;
    return (statement.transactions || [])
      .filter((item) => item.type === "CREDIT" && item.referenceNumber)
      .map((item) => ({
        type: "transfer" as const,
        paymentId: item.referenceNumber!,
        amount: Math.round(Number(item.amount?.value || 0) * 100),
        currency: item.amount?.currency || "",
        reference: `${item.details?.paymentReference || ""} ${item.details?.description || ""}`,
      }));
  },
});
