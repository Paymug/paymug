import type { PluginCheckoutButtonProps } from "./PluginCheckoutButton.types";
import type { CardFormCheckout } from "./card-form.types";

export async function createPluginCheckout(
  providerId: string,
  {
    subscription,
    ...details
  }: Omit<PluginCheckoutButtonProps, "provider" | "disabled" | "several">
): Promise<{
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
    checkoutUrl?: string;
    fields?: Record<string, string | number>;
    embed?: CardFormCheckout;
    error?: string;
  };
  if (!response.ok || !data.checkoutUrl) {
    throw new Error(data.error || "Could not start checkout");
  }
  const { checkoutUrl, fields, embed } = data;
  return { checkoutUrl, fields, embed };
}

/** Some providers verify the posted field order, so keep it as received. */
export function openCheckout({
  checkoutUrl,
  fields,
}: {
  checkoutUrl: string;
  fields?: Record<string, string | number>;
}) {
  if (!fields) {
    window.location.assign(checkoutUrl);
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
  document.body.appendChild(form);
  form.submit();
}
