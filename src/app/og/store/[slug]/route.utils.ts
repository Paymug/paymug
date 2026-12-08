import { createSocialImageResponse } from "@/lib/social-image-response";
import { getStoreBySlug } from "@/lib/stores";
import type { StoreSocialImageRouteContext } from "./route.types";
import { getRequestMode } from "@/lib/request-mode";

export async function getStoreSocialImage(
  request: Request,
  context: StoreSocialImageRouteContext,
): Promise<Response> {
  const { slug } = await context.params;
  const store = await getStoreBySlug(slug, await getRequestMode());
  return createSocialImageResponse(
    store?.coverImageUrl || store?.logoImageUrl,
    request.url,
  );
}
