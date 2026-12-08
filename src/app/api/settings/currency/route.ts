import { getSessionUser } from "@/lib/auth";
import { getCurrencyRates, saveCurrencyRates } from "@/lib/currencies";
import { parseCurrencyRates } from "@/lib/currency.utils";
import { getStoreById } from "@/lib/stores";
import { jsonError } from "@/lib/utils";

async function findActiveStore() {
  const user = await getSessionUser();
  if (!user) return undefined;
  return getStoreById(user.activeStoreId, user.id, user.environment);
}

export async function GET() {
  const store = await findActiveStore();
  if (!store) return jsonError("Unauthorized", 401);
  return Response.json({
    storeCurrency: store.currency,
    rates: await getCurrencyRates(store.id, store.environment),
  });
}

export async function PUT(request: Request) {
  const store = await findActiveStore();
  if (!store) return jsonError("Unauthorized", 401);
  const body = (await request.json().catch(() => null)) as {
    rates?: unknown;
  } | null;
  if (!Array.isArray(body?.rates) || body.rates.length > 40) {
    return jsonError("Invalid currency list");
  }
  const rates = parseCurrencyRates(body.rates);
  if (
    rates.length !== body.rates.length ||
    rates.some((item) => item.code === store.currency.toUpperCase())
  ) {
    return jsonError(
      "Each currency needs a 3-letter code, listed once, and a rate above 0",
    );
  }
  await saveCurrencyRates(store.id, store.environment, rates);
  return Response.json({ rates });
}
