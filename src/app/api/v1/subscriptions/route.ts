import { authorizeApiKey } from "@/lib/api-keys";
import { listFeatureRecords } from "@/lib/feature-records";
import { getRequestMode } from "@/lib/request-mode";

export async function GET(req: Request) {
  const auth = await authorizeApiKey(req, "subscriptions", "read");
  if ("error" in auth) return auth.error;
  const { apiKey } = auth;
  return Response.json({
    subscriptions: await listFeatureRecords(
      apiKey.userId,
      "subscriptions",
      await getRequestMode()
    ),
  });
}
