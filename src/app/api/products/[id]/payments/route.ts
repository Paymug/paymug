import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { findProductById } from "@/lib/db";
import {
  getProductPaymentMethods,
  getStorePaymentMethods,
  isKnownPaymentMethod,
  listPaymentMethodOptions,
  saveProductPaymentMethods,
} from "@/lib/payment-methods";
import { getStoreById } from "@/lib/stores";
import { jsonError } from "@/lib/utils";

type Ctx = { params: Promise<{ id: string }> };

async function findOwnProduct(ctx: Ctx) {
  const user = await getSessionUser();
  if (!user) return undefined;
  const product = await findProductById((await ctx.params).id);
  if (!product || product.userId !== user.id) return undefined;
  const store = await getStoreById(product.storeId, user.id, product.environment);
  return store ? { user, product, store } : undefined;
}

export async function GET(_request: Request, ctx: Ctx) {
  const own = await findOwnProduct(ctx);
  if (!own) return jsonError("Not found", 404);
  const [custom, storeMethods, methods] = await Promise.all([
    getProductPaymentMethods(own.product.id),
    getStorePaymentMethods(own.store),
    listPaymentMethodOptions(own.store.id),
  ]);
  return Response.json({ custom, storeMethods, methods });
}

const schema = z.object({
  methods: z
    .array(z.string().refine(isKnownPaymentMethod))
    .min(1)
    .max(20)
    .nullable(),
});

export async function PUT(request: Request, ctx: Ctx) {
  const own = await findOwnProduct(ctx);
  if (!own) return jsonError("Not found", 404);
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Choose at least one payment method");
  const methods = parsed.data.methods && [...new Set(parsed.data.methods)];
  await saveProductPaymentMethods(own.product.id, methods);
  return Response.json({ custom: methods });
}
