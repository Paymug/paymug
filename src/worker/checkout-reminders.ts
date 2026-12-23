import type {
  CheckoutReminderProcessingResult,
  WorkerCheckoutReminderRow,
} from "./checkout-reminders.types";
import { workerHasProFeature } from "./app-license";
import { renderCheckoutReminderEmail } from "../lib/checkout-reminder-email";

function parseSender(value: string) {
  const match = value.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return match
    ? { name: match[1].trim(), email: match[2].trim() }
    : value.trim();
}

export async function processCheckoutReminders(
  env: CloudflareEnv,
  now = new Date(),
): Promise<CheckoutReminderProcessingResult> {
  const result = { sent: 0, cancelled: 0, failed: 0 };
  if (!(await workerHasProFeature(env.DB, "automations", now))) return result;
  const reminders = await env.DB.prepare(
    "SELECT cr.id, cr.store_id, cr.product_id, cr.customer_email, cr.customer_name, cr.product_name, cr.checkout_url, cr.created_at, CASE WHEN m.key IS NULL THEN s.name ELSE json_extract(m.value, '$.name') END AS store_name, CASE WHEN m.key IS NULL THEN s.email_from ELSE json_extract(m.value, '$.emailFrom') END AS store_email_from, CASE WHEN m.key IS NULL THEN s.email_reply_to ELSE json_extract(m.value, '$.emailReplyTo') END AS store_email_reply_to, CASE WHEN json_type(m.value, '$.abandonedCheckoutEmailSubject') IS NULL THEN s.abandoned_checkout_email_subject ELSE json_extract(m.value, '$.abandonedCheckoutEmailSubject') END AS email_subject, CASE WHEN json_type(m.value, '$.abandonedCheckoutEmailBody') IS NULL THEN s.abandoned_checkout_email_body ELSE json_extract(m.value, '$.abandonedCheckoutEmailBody') END AS email_body, EXISTS (SELECT 1 FROM orders o WHERE o.store_id = cr.store_id AND o.product_id = cr.product_id AND lower(o.customer_email) = lower(cr.customer_email) AND o.status = 'paid' AND o.created_at >= cr.created_at) AS has_paid_order FROM checkout_reminders cr JOIN stores s ON s.id = cr.store_id LEFT JOIN app_meta m ON cr.environment = 'sandbox' AND m.key = 'sandbox:store:' || s.id WHERE cr.due_at <= ? AND cr.sent_at IS NULL AND cr.cancelled_at IS NULL AND CASE WHEN m.key IS NULL THEN s.abandoned_checkout_reminders_enabled ELSE json_extract(m.value, '$.abandonedCheckoutRemindersEnabled') END = 1 ORDER BY cr.due_at ASC LIMIT 100",
  )
    .bind(now.toISOString())
    .all<WorkerCheckoutReminderRow>();
  const configuredFrom = env.EMAIL_FROM;
  if (!configuredFrom) return { ...result, failed: reminders.results.length };

  for (const reminder of reminders.results) {
    if (reminder.has_paid_order) {
      await env.DB.prepare(
        "UPDATE checkout_reminders SET cancelled_at = ?, updated_at = ? WHERE id = ?",
      )
        .bind(now.toISOString(), now.toISOString(), reminder.id)
        .run();
      result.cancelled += 1;
      continue;
    }
    const { subject, html, text } = renderCheckoutReminderEmail(
      { subject: reminder.email_subject, body: reminder.email_body },
      {
        name: reminder.customer_name,
        email: reminder.customer_email,
        productName: reminder.product_name,
        storeName: reminder.store_name,
        checkoutUrl: reminder.checkout_url,
      },
    );
    try {
      await env.EMAIL.send({
        to: reminder.customer_email,
        from: parseSender(configuredFrom),
        ...(reminder.store_email_reply_to || reminder.store_email_from
          ? {
              replyTo:
                reminder.store_email_reply_to || reminder.store_email_from!,
            }
          : {}),
        subject,
        html,
        text,
      });
      await env.DB.prepare(
        "UPDATE checkout_reminders SET sent_at = ?, updated_at = ? WHERE id = ?",
      )
        .bind(now.toISOString(), now.toISOString(), reminder.id)
        .run();
      result.sent += 1;
    } catch (error) {
      console.error("Abandoned checkout reminder failed", reminder.id, error);
      result.failed += 1;
    }
  }
  return result;
}
