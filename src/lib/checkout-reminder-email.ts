import type {
  CheckoutReminderEmailTemplate,
  CheckoutReminderEmailValues,
} from "./checkout-reminder-email.types";

// Imported by the worker and the dashboard editor: keep free of server-only code.

export const defaultCheckoutReminderSubject =
  "Still interested in {{product_name}}?";

export const defaultCheckoutReminderBody = `Hi {{name}},

You recently viewed {{product_name}} from {{store_name}}. You can continue your checkout here:

{{checkout_url}}

If you already purchased it, you can ignore this message.`;

export const checkoutReminderPlaceholders = [
  { token: "{{name}}", label: "Customer name" },
  { token: "{{email}}", label: "Customer email" },
  { token: "{{product_name}}", label: "Product name" },
  { token: "{{store_name}}", label: "Store name" },
  { token: "{{checkout_url}}", label: "Continue checkout link" },
];

const buttonStyle =
  "display:inline-block;padding:12px 18px;border-radius:10px;background:#f5c518;color:#14120b;font-weight:700;text-decoration:none";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function fill(template: string, values: Record<string, string>) {
  return template.replace(
    /\{\{\s*(\w+)\s*\}\}/g,
    (match, key: string) => values[key] ?? match,
  );
}

export function renderCheckoutReminderEmail(
  template: CheckoutReminderEmailTemplate,
  input: CheckoutReminderEmailValues,
) {
  const values = {
    name: input.name?.trim() || "there",
    email: input.email,
    product_name: input.productName,
    store_name: input.storeName,
    checkout_url: input.checkoutUrl,
  };
  const subject = fill(
    template.subject?.trim() || defaultCheckoutReminderSubject,
    values,
  ).replace(/[\r\n]+/g, " ");

  let body = (template.body?.trim() || defaultCheckoutReminderBody).replace(
    /\r\n/g,
    "\n",
  );
  // A reminder without the checkout link is useless, so always include it.
  if (!/\{\{\s*checkout_url\s*\}\}/.test(body)) {
    body += "\n\n{{checkout_url}}";
  }

  const url = escapeHtml(input.checkoutUrl);
  const escaped = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, escapeHtml(value)]),
  );
  const html = body
    .split(/\n{2,}/)
    .map((paragraph) => {
      if (/^\s*\{\{\s*checkout_url\s*\}\}\s*$/.test(paragraph)) {
        return `<p><a href="${url}" style="${buttonStyle}">Continue checkout</a></p>`;
      }
      const content = fill(escapeHtml(paragraph), {
        ...escaped,
        checkout_url: `<a href="${url}">${url}</a>`,
      });
      return `<p>${content.replace(/\n/g, "<br>")}</p>`;
    })
    .join("");

  return { subject, html, text: fill(body, values) };
}
