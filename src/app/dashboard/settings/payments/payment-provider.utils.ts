import type {
  PaymentProviderResponse,
  ProviderFeeResponse,
} from "./page.types";

export async function fetchPaymentProvider(): Promise<PaymentProviderResponse> {
  const response = await fetch("/api/payments/provider");
  const data = (await response.json()) as PaymentProviderResponse;
  if (!response.ok) throw new Error(data.error || "Could not load payment provider");
  return data;
}

export async function savePaymentMethods(
  enabled: string[]
): Promise<PaymentProviderResponse> {
  const response = await fetch("/api/payments/provider", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
  const data = (await response.json()) as PaymentProviderResponse;
  if (!response.ok) throw new Error(data.error || "Could not save payment methods");
  return data;
}

export async function savePluginSettings(
  providerId: string,
  settings: Record<string, unknown>
) {
  const response = await fetch(
    `/api/payments/plugins/${encodeURIComponent(providerId)}/settings`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    }
  );
  if (!response.ok) {
    const data = (await response.json()) as { error?: string };
    throw new Error(data.error || "Could not save");
  }
}

export async function fetchProviderFee(
  providerId: string
): Promise<ProviderFeeResponse> {
  const response = await fetch(
    `/api/payments/plugins/${encodeURIComponent(providerId)}/settings`
  );
  const data = (await response.json()) as ProviderFeeResponse;
  if (!response.ok) throw new Error(data.error || "Could not load the fee");
  return data;
}
