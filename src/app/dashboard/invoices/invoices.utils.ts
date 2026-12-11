export async function sendInvoice(
  url: string,
  method: "POST" | "PATCH",
  body: object,
) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => null)) as {
    error?: string;
    invoice?: { id: string };
  } | null;
  if (!response.ok) {
    throw new Error(data?.error || "Could not save the invoice");
  }
  return data;
}
