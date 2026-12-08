import { z } from "zod";
import { subscribeCheckoutCustomer } from "@/lib/commerce-features";
import { findUserByStoreSlug } from "@/lib/db";
import { getRequestMode } from "@/lib/request-mode";
import { jsonError } from "@/lib/utils";
import type { StoreSubscribeRouteContext } from "./route.types";

const subscribeSchema = z.object({
  email: z.string().email(),
  name: z.string().trim().max(120).optional(),
});

export async function POST(
  req: Request,
  { params }: StoreSubscribeRouteContext
) {
  const { slug } = await params;
  const seller = await findUserByStoreSlug(slug, await getRequestMode());
  if (!seller) return jsonError("Store not found", 404);
  const environment = await getRequestMode();
  const parsed = subscribeSchema.safeParse(await req.json());
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message || "Invalid email");
  }
  await subscribeCheckoutCustomer(
    seller.id,
    parsed.data.email,
    parsed.data.name,
    environment
  );
  return Response.json({ subscribed: true });
}
