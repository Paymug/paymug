import { getSessionUser } from "@/lib/auth";
import { getStripeCredentials } from "@/lib/payment-credentials";
import { jsonError } from "@/lib/utils";
import { registerStripePaymentDomain } from "@paymug/plugin-stripe/api";

/** Tells Stripe this site may show Apple Pay and Google Pay. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const body = (await request.json().catch(() => null)) as {
    mode?: string;
  } | null;
  const mode = body?.mode;
  if (mode !== "sandbox" && mode !== "live") return jsonError("Invalid mode");
  const connection = await getStripeCredentials(user.id, mode, user.activeStoreId);
  if (!connection) return jsonError("Set the Stripe secret key first", 409);
  const { hostname } = new URL(request.url);
  try {
    await registerStripePaymentDomain(connection.secretKey, hostname);
    return Response.json({ domain: hostname });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Could not register the domain",
      502,
    );
  }
}
