import { authorizeApiKey } from "@/lib/api-keys";
import { listOrdersByUser } from "@/lib/db";
import { getRequestMode } from "@/lib/request-mode";

export async function GET(req: Request) {
  const auth = await authorizeApiKey(req, "orders", "read");
  if ("error" in auth) return auth.error;
  const { apiKey } = auth;
  return Response.json({
    orders: await listOrdersByUser(
      apiKey.userId,
      undefined,
      await getRequestMode()
    ),
  });
}
