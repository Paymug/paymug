import { createHmac, timingSafeEqual } from "node:crypto";
import { reconcileExpiredGitHubLicenses } from "@/lib/github-access";
import { getRuntimeEnvValue } from "@/lib/runtime-env";
import { jsonError } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Must match the token made in `src/worker/license-expiry.ts`. */
function isValidToken(token: string | null, secret: string) {
  const expected = Buffer.from(
    createHmac("sha256", secret).update("license-expiry").digest("hex"),
  );
  const candidate = Buffer.from(token || "");
  return (
    expected.length === candidate.length && timingSafeEqual(expected, candidate)
  );
}

/** Called by the cron worker only. */
export async function POST(request: Request) {
  const secret = await getRuntimeEnvValue("AUTH_SECRET");
  if (!secret || !isValidToken(request.headers.get("x-license-expiry"), secret)) {
    return jsonError("Unauthorized", 401);
  }
  return Response.json(await reconcileExpiredGitHubLicenses());
}
