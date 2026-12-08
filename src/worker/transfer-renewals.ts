/**
 * Transfer subscriptions are not charged automatically. The reminder code lives
 * in the app, so the worker only asks the app to run it, authenticated with an
 * HMAC of AUTH_SECRET.
 */
export async function runTransferRenewals(
  env: CloudflareEnv,
  callApp: (request: Request) => Promise<Response>,
): Promise<unknown> {
  if (!env.AUTH_SECRET) return { skipped: "AUTH_SECRET is not set" };
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.AUTH_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode("transfer-renewals"),
  );
  const token = [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const origin =
    (env as { NEXT_PUBLIC_APP_URL?: string }).NEXT_PUBLIC_APP_URL ||
    "https://localhost";
  const response = await callApp(
    new Request(new URL("/api/internal/subscriptions/renewals", origin), {
      method: "POST",
      headers: { "x-transfer-renewals": token },
    }),
  );
  return response.ok ? response.json() : { error: response.status };
}
