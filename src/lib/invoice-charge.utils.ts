import {
  convertAmount,
  type CurrencyConversion,
  type CurrencyRate,
} from "./currency.utils";
import type { InvoiceCharge } from "./invoice-payments.types";
import type { Invoice } from "./invoices.types";

/** The store's rates, seen from the invoice's currency. */
export function listInvoiceConversions(
  currency: string,
  rates: CurrencyRate[],
  storeCurrency: string,
): CurrencyConversion[] {
  const all = [{ code: storeCurrency.toUpperCase(), rate: 1 }, ...rates];
  const from = all.find((item) => item.code === currency)?.rate;
  if (!from) return [];
  return all
    .filter((item) => item.code !== currency)
    .map(({ code, rate }) => ({ currency: code, factor: rate / from }));
}

/**
 * What a method charges: the invoice total, or a converted one when it cannot
 * take that currency. Undefined when there is no rate for any it can take.
 */
export function getInvoiceCharge(
  amount: number,
  currency: string,
  accepted: string[] | undefined,
  conversions: CurrencyConversion[],
) {
  if (!accepted || accepted.includes(currency)) {
    return { amount, currency, converted: false };
  }
  const conversion = conversions.find((item) =>
    accepted.includes(item.currency),
  );
  return (
    conversion && {
      amount: convertAmount(amount, conversion),
      currency: conversion.currency,
      converted: true,
    }
  );
}

/** The whole invoice in the currency a method charges. */
export function convertInvoice(invoice: Invoice, charge?: InvoiceCharge): Invoice {
  if (!charge?.converted || !invoice.total) return invoice;
  const conversion = {
    currency: charge.currency,
    factor: charge.amount / invoice.total,
  };
  const convert = (amount?: number) =>
    amount === undefined ? undefined : convertAmount(amount, conversion);
  return {
    ...invoice,
    currency: charge.currency,
    items: invoice.items.map((item) => ({
      ...item,
      unitAmount: convert(item.unitAmount),
      amount: convert(item.amount),
    })),
    // Exactly what is charged, even if rounded lines differ by a unit.
    subtotal: charge.amount,
    total: charge.amount,
  };
}
