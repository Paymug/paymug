import { createHmac, timingSafeEqual } from "node:crypto";
import {
  definePaymentProvider,
  parseReminderDays,
  REMINDER_DAYS_FIELD,
  WebhookSignatureError,
  type PaymentMode,
  type PaymentProviderContext,
  type PluginSettingField,
} from "@paymug/plugin-sdk";
import type {
  ApiPayBankList,
  ApiPayDelivery,
  ApiPayPaymentRequest,
  ApiPayWebhook,
  ApiPayWebhookRecord,
} from "./types";

/** Shown to the buyer, in this order. */
const BANK_FIELDS: PluginSettingField[] = [
  { key: "bankName", label: "Bank", required: true, placeholder: "MB Bank" },
  {
    key: "accountNumber",
    label: "Account number",
    required: true,
    help: "If ApiPay gave this bank a virtual account (VA) number, enter that one.",
  },
  { key: "accountHolder", label: "Account holder", required: true },
  { key: "note", label: "Note to buyer" },
];

const API_BASE = "https://app.apipay.vn/v1/client";
const MAX_QR_AMOUNT = 300_000_000;

const keyName = (mode: PaymentMode, key: "ACCESS_KEY" | "SECRET_KEY") =>
  `APIPAY_${mode.toUpperCase()}_${key}`;

const secretName = (mode: PaymentMode) =>
  `APIPAY_${mode.toUpperCase()}_WEBHOOK_SECRET`;

/** Bank details are enough to sell; the secret only confirms payments for us. */
function envFor(mode: PaymentMode) {
  return {
    required: [],
    webhook: [secretName(mode)],
    optional: [keyName(mode, "ACCESS_KEY"), keyName(mode, "SECRET_KEY")],
  };
}

/** Calls the ApiPay API and returns the `data` part of the answer. */
async function callApiPay<T>(
  context: PaymentProviderContext,
  path: string,
  body?: object,
): Promise<T> {
  const accessKey = context.env[keyName(context.mode, "ACCESS_KEY")];
  const secretKey = context.env[keyName(context.mode, "SECRET_KEY")];
  const auth = Buffer.from(`${accessKey}:${secretKey}`).toString("base64");
  const response = await context.fetch(`${API_BASE}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${auth}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`ApiPay request failed (${response.status})`);
  }
  return ((await response.json()) as { data: T }).data;
}

/** List answers may be a bare array or wrapped in an object. */
function rows<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const list = Object.values((data as object) || {}).find(Array.isArray);
  return (list as T[]) || [];
}

async function findBank(context: PaymentProviderContext, accountNumber: string) {
  const banks = await callApiPay<ApiPayBankList>(
    context,
    "/banks?status=ACTIVE&limit=50",
  );
  const wanted = accountNumber.replace(/\s/g, "");
  const bank =
    banks.message?.find(
      (item) => item.accountNumber === wanted || item.vaNumber === wanted,
    ) ??
    // ApiPay's sandbox has only its own TEST account, never the seller's.
    (context.mode === "sandbox"
      ? banks.message?.find((item) => item.accountNumber?.startsWith("TEST"))
      : undefined);
  if (!bank) {
    throw new Error("The account number is not an active ApiPay bank");
  }
  return bank;
}

/** What our webhook answered tells whether the signature passed. */
function testResult(status: number) {
  if (status === 401) {
    return {
      ok: false,
      message:
        "Wrong webhook key. Copy the signing secret from ApiPay again into APIPAY_SANDBOX_WEBHOOK_SECRET.",
    };
  }
  // 400 comes after the signature check, so the key is right.
  if ((status >= 200 && status < 300) || status === 400) {
    return {
      ok: true,
      message: "Webhook key is correct. ApiPay's test arrived and passed.",
    };
  }
  return {
    ok: false,
    message: `ApiPay reached the webhook address but got error ${status}.`,
  };
}

function isSignedByApiPay(body: string, signature: string | null, secret: string) {
  const expected = createHmac("sha256", secret).update(body, "utf8").digest();
  const received = Buffer.from(signature || "", "hex");
  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}

export default definePaymentProvider({
  id: "apipay",
  name: "ApiPay",
  checkoutName: "Bank transfer",
  env: { sandbox: envFor("sandbox"), live: envFor("live") },
  allowedHosts: ["app.apipay.vn"],
  currencies: ["VND"],
  settings: [...BANK_FIELDS, REMINDER_DAYS_FIELD],
  setupSteps: [
    "Optional: skip these steps and use Mark as paid in Orders after the money arrives.",
    "For automatic confirmation, in my.apipay.vn, connect the bank account entered above.",
    "Under Webhooks, add the webhook URL and select the transaction.in event.",
    "Copy the webhook's signing secret into the environment variable above.",
    "For a QR code at checkout, also create an API key under Integrations > Web App > API Keys and set the optional variables.",
  ],

  transfer: {
    unavailable(_settings, { amount, currency }) {
      if (currency !== "VND") return "ApiPay only supports VND products";
      return amount % 100 === 0 ? undefined : "ApiPay amounts must be whole VND";
    },
    details(settings) {
      return BANK_FIELDS.filter((field) => settings[field.key]).map((field) => ({
        label: field.label,
        value: settings[field.key],
      }));
    },
    async qrCode(context, settings, { amount, reference }) {
      const { mode, env } = context;
      if (!env[keyName(mode, "ACCESS_KEY")] || !env[keyName(mode, "SECRET_KEY")]) {
        return undefined;
      }
      if (amount / 100 > MAX_QR_AMOUNT) return undefined;
      const bank = await findBank(context, settings.accountNumber);
      const request = await callApiPay<ApiPayPaymentRequest>(
        context,
        "/payment-requests",
        {
          bankPublicId: bank.publicId,
          amount: String(amount / 100),
          content: reference,
        },
      );
      // A code with a changed reference could never be matched to the order.
      return request.content?.includes(reference) ? request.qrUrl : undefined;
    },
    renewals: {
      reminderDays: (settings) => parseReminderDays(settings.reminderDays),
    },
  },

  async testWebhook(context, settings, { webhookUrl }) {
    const missing = (["ACCESS_KEY", "SECRET_KEY"] as const)
      .map((key) => keyName(context.mode, key))
      .filter((name) => !context.env[name]);
    if (missing.length) {
      return { ok: false, message: `Set ${missing.join(" and ")} first.` };
    }
    if (!settings.accountNumber) {
      return { ok: false, message: "Save the sandbox account number first." };
    }
    const webhook = rows<ApiPayWebhookRecord>(
      await callApiPay(context, "/webhooks?limit=100"),
    ).find((item) => item.webhookUrl === webhookUrl);
    if (!webhook) {
      return {
        ok: false,
        message: `ApiPay has no webhook for ${webhookUrl}. Add it in ApiPay first.`,
      };
    }
    const history = async () =>
      rows<ApiPayDelivery>(
        await callApiPay(
          context,
          `/webhooks/${encodeURIComponent(webhook.id)}/history`,
        ),
      );
    const seen = new Set((await history()).map((item) => item.id));

    const bank = await findBank(context, settings.accountNumber);
    const { publicId } = await callApiPay<ApiPayPaymentRequest>(
      context,
      "/payment-requests",
      {
        bankPublicId: bank.publicId,
        amount: "10000",
        content: `TEST${Date.now().toString(36).toUpperCase()}`,
      },
    );
    // Only sandbox keys give test requests; never mark a real one as paid.
    if (!publicId?.startsWith("test_pr_")) {
      return {
        ok: false,
        message: "These are not ApiPay sandbox keys (they start with ak_test_).",
      };
    }
    const paid = await context.fetch(
      `https://app.apipay.vn/v1/payment-requests/${encodeURIComponent(publicId)}/pay`,
      { method: "POST", signal: AbortSignal.timeout(5000) },
    );
    if (!paid.ok) {
      throw new Error(`ApiPay could not run the test payment (${paid.status})`);
    }

    for (let attempt = 0; attempt < 8; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const delivery = (await history()).find(
        (item) => !seen.has(item.id) && item.responseCode,
      );
      if (delivery) return testResult(Number(delivery.responseCode));
    }
    return {
      ok: false,
      message:
        "Test payment made, but nothing arrived yet. Check the webhook history in ApiPay.",
    };
  },

  async parseWebhook(context, request) {
    const body = await request.text();
    const signature = request.headers.get("apipay-signature");
    if (!isSignedByApiPay(body, signature, context.env[secretName(context.mode)])) {
      throw new WebhookSignatureError("Invalid ApiPay signature");
    }
    const { event, sandbox, data } = JSON.parse(body) as ApiPayWebhook;
    // `payment_request.completed` repeats the same money, so it is skipped.
    if (event !== "transaction.in" || !data || data.type !== "IN") return null;
    // A test event must never deliver a real order.
    if (context.mode === "live" && sandbox) return null;
    if (data.connectedAccount) return null;
    const paymentId = data.transactionId || data.publicId;
    if (!paymentId) throw new Error("ApiPay event has no transaction id");
    return {
      type: "transfer",
      paymentId,
      amount: Math.round(Number(data.amount || 0) * 100),
      currency: "VND",
      reference: data.content || "",
    };
  },
});
