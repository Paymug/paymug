import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  getCurrencyRates,
  getProductCurrencyPrices,
  saveProductCurrencyPrices,
} from "@/lib/currencies";
import { findProductById } from "@/lib/db";
import { jsonError } from "@/lib/utils";

type Ctx = { params: Promise<{ id: string }> };

async function findOwnProduct(ctx: Ctx) {
  const user = await getSessionUser();
  if (!user) return undefined;
  const product = await findProductById((await ctx.params).id);
  return product?.userId === user.id && product.storeId ? product : undefined;
}

export async function GET(_request: Request, ctx: Ctx) {
  const product = await findOwnProduct(ctx);
  if (!product?.storeId) return jsonError("Not found", 404);
  const [rates, prices] = await Promise.all([
    getCurrencyRates(product.storeId, product.environment),
    getProductCurrencyPrices(product.id),
  ]);
  return Response.json({
    rates: rates.filter((item) => item.code !== product.currency.toUpperCase()),
    prices,
  });
}

const schema = z.object({
  prices: z.record(
    z.string().length(3),
    z.number().int().positive().max(100_000_000_000),
  ),
});

export async function PUT(request: Request, ctx: Ctx) {
  const product = await findOwnProduct(ctx);
  if (!product) return jsonError("Not found", 404);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Prices must be above 0");
  await saveProductCurrencyPrices(product.id, parsed.data.prices);
  return Response.json({ prices: parsed.data.prices });
}
