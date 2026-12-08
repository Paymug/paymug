import { authorizeApiKey } from "@/lib/api-keys";
import { listProductsByUser } from "@/lib/db";
import { getRequestMode } from "@/lib/request-mode";

export async function GET(req: Request) {
  const auth = await authorizeApiKey(req, "products", "read");
  if ("error" in auth) return auth.error;
  const { apiKey } = auth;
  return Response.json({
    products: await listProductsByUser(
      apiKey.userId,
      undefined,
      await getRequestMode()
    ),
  });
}
