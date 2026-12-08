import { processTransferRenewals } from "@/lib/payment-plugins/transfer-renewals";
import { isValidRenewalToken } from "@/lib/payment-plugins/renewal-token";
import { getRuntimeEnvValue } from "@/lib/runtime-env";
import { jsonError } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Called by the cron worker only. */
export async function POST(request: Request) {
  const secret = await getRuntimeEnvValue("AUTH_SECRET");
  const token = request.headers.get("x-transfer-renewals");
  if (!secret || !isValidRenewalToken(token, secret)) {
    return jsonError("Unauthorized", 401);
  }
  return Response.json(await processTransferRenewals(request.url));
}
