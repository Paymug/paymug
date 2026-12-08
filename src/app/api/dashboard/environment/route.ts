import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  updateUser,
} from "@/lib/db";
import { jsonError } from "@/lib/utils";
import { getStoreById } from "@/lib/stores";
import { hasReadyPaymentMethod } from "@/lib/payment-methods";
import { getGatewayName } from "@/lib/payment-plugins/registry";

const environmentSchema = z.object({
  environment: z.enum(["sandbox", "live"]),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);

  const parsed = environmentSchema.safeParse(await req.json());
  if (!parsed.success) return jsonError("Invalid environment");

  const { environment } = parsed.data;
  const store = await getStoreById(user.activeStoreId, user.id);
  if (!(await hasReadyPaymentMethod(store, environment))) {
    const label = environment === "live" ? "live" : "sandbox";
    const provider = getGatewayName(store?.paymentGateway || "paypal");
    return jsonError(
      `${provider} ${label} setup must be finished before switching environments.`,
      409
    );
  }

  await updateUser(user.id, { environment });
  return Response.json({ environment });
}
