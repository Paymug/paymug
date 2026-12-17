import type { PluginCheckoutButtonProps } from "./PluginCheckoutButton.types";
import type { CardFormCheckout } from "./card-form.types";
import { isEmbedPage, leaveEmbed, successPagePath } from "./embed-bridge.utils";

export async function createPluginCheckout(
  providerId: string,
  {
    subscription,
    ...details
  }: Omit<PluginCheckoutButtonProps, "provider" | "disabled" | "several">
): Promise<{
  orderId?: string;
  checkoutUrl: string;
  fields?: Record<string, string | number>;
  embed?: CardFormCheckout;
}> {
  const response = await fetch(
    `/api/payments/plugins/${encodeURIComponent(providerId)}/${
      subscription ? "create-subscription" : "create-session"
    }`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(details),
    }
  );
  const data = (await response.json()) as {
    orderId?: string;
    recordId?: string;
    checkoutUrl?: string;
    fields?: Record<string, string | number>;
    embed?: CardFormCheckout;
    error?: string;
  };
  if (!response.ok || !data.checkoutUrl) {
    throw new Error(data.error || "Could not start checkout");
  }
  const { orderId, fields, embed } = data;
  let { checkoutUrl } = data;
  // In the box, our own order page keeps the embedded layout.
  if (orderId && isEmbedPage()) {
    const page = new URL(successPagePath(orderId), window.location.origin);
    // Lets the page ask the provider, as the normal approval page does.
    if (data.recordId) page.searchParams.set("recordId", data.recordId);
    const inBox = page.href;
    if (embed) embed.successUrl = inBox;
    // Transfers have no provider page: this is the order's page already.
    if (new URL(checkoutUrl).pathname.endsWith("/checkout/success")) {
      checkoutUrl = inBox;
    }
  }
  return { orderId, checkoutUrl, fields, embed };
}

/** Some providers verify the posted field order, so keep it as received. */
export function openCheckout(
  {
    checkoutUrl,
    fields,
  }: {
    checkoutUrl: string;
    fields?: Record<string, string | number>;
  },
  /** Already opened by `openPaymentTab`. */
  tab?: Window | null,
) {
  if (!tab && leaveEmbed(checkoutUrl, fields)) return;
  if (!fields) {
    if (!tab) return window.location.assign(checkoutUrl);
    tab.opener = null;
    tab.location.replace(checkoutUrl);
    return;
  }
  const form = document.createElement("form");
  form.method = "POST";
  form.action = checkoutUrl;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = String(value);
    form.appendChild(input);
  }
  if (tab) form.target = tab.name;
  document.body.appendChild(form);
  form.submit();
  if (tab) {
    tab.opener = null;
    form.remove();
  }
}
