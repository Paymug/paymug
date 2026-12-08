export interface CurrencyRate {
  code: string;
  /** How much of this currency equals 1 of the store currency. */
  rate: number;
}

/** A payment converted to another currency: multiply by `factor`. */
export interface CurrencyConversion {
  currency: string;
  factor: number;
}

const NO_DECIMALS = new Set([
  "BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW",
  "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF",
]);

/** Any three letters, so sellers can add codes the built-in list lacks. */
export function isCurrencyCode(code: string): boolean {
  return /^[A-Z]{3}$/.test(code);
}

/** "VND — Vietnamese Dong", or the bare code when it has no known name. */
export function getCurrencyLabel(code: string): string {
  const name = new Intl.DisplayNames(["en"], { type: "currency" }).of(code);
  return name && name !== code ? `${code} — ${name}` : code;
}

/** Amounts are in hundredths; some currencies only allow whole units. */
export function convertAmount(
  amount: number,
  { currency, factor }: CurrencyConversion,
): number {
  const converted = amount * factor;
  return NO_DECIMALS.has(currency)
    ? Math.round(converted / 100) * 100
    : Math.round(converted);
}

export function parseCurrencyRates(input: unknown): CurrencyRate[] {
  if (!Array.isArray(input)) return [];
  const rates = new Map<string, number>();
  for (const row of input as Array<Partial<CurrencyRate> | null>) {
    const code = String(row?.code || "").trim().toUpperCase();
    const rate = Number(row?.rate);
    if (isCurrencyCode(code) && Number.isFinite(rate) && rate > 0) {
      rates.set(code, rate);
    }
  }
  return [...rates].map(([code, rate]) => ({ code, rate }));
}

/** What the buyer actually pays for an order. */
export function getOrderCharge(order: {
  amount: number;
  currency: string;
  chargeAmount?: number;
  chargeCurrency?: string;
}) {
  return order.chargeAmount !== undefined && order.chargeCurrency
    ? { amount: order.chargeAmount, currency: order.chargeCurrency }
    : { amount: order.amount, currency: order.currency.toUpperCase() };
}
