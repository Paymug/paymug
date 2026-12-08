import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/** Must match the token made in `src/worker/transfer-renewals.ts`. */
export function isValidRenewalToken(token: string | null, secret: string) {
  if (!token) return false;
  const expected = Buffer.from(
    createHmac("sha256", secret).update("transfer-renewals").digest("hex"),
  );
  const candidate = Buffer.from(token);
  return (
    expected.length === candidate.length && timingSafeEqual(expected, candidate)
  );
}
