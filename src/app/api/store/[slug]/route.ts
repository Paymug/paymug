import { findUserByStoreSlug, listProductsByUser } from "@/lib/db";
import { getStoreById } from "@/lib/stores";
import { jsonError } from "@/lib/utils";
import { getRequestMode } from "@/lib/request-mode";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  const user = await findUserByStoreSlug(slug, await getRequestMode());
  if (!user) return jsonError("Store not found", 404);
  const store = await getStoreById(user.activeStoreId, user.id, await getRequestMode());

  const products = (await listProductsByUser(
    user.id,
    user.activeStoreId,
    await getRequestMode(),
  ))
    .filter(
      (product) =>
        product.status === "published" && !product.hideFromStorefront,
    )
    .map(({
      deliveryContent: _,
      redirectUrl: ________,
      generateLicense: __,
      licenseType: _____,
      licenseUpdatePeriodUnit: ______,
      licenseUpdatePeriodCount: _______,
      githubRepoOwner: ___,
      githubRepoName: ____,
      ...p
    }) => p);

  return Response.json({
    store: {
      name: store?.name || user.storeName,
      slug: user.storeSlug,
      description: store?.description || "",
      logoImageUrl: store?.logoImageUrl,
      coverImageUrl: store?.coverImageUrl,
    },
    products,
  });
}
