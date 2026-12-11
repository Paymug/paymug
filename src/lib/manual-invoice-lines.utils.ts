import { defaultExtraSeatLabel } from "./extra-seats";
import type {
  InvoiceLineProduct,
  InvoiceLineRequest,
  ManualInvoiceLine,
} from "./manual-invoices.types";
import { resolveProductConfiguration } from "./product-configurations";

const optionsKey = (options: Record<string, string> = {}) =>
  JSON.stringify(Object.entries(options).sort());

/**
 * Prices one item from its product. An item already saved with the same choices
 * keeps its price, so later product changes do not rewrite the invoice.
 */
export function priceInvoiceLine(
  request: InvoiceLineRequest,
  product: InvoiceLineProduct | undefined,
  saved: { lines: ManualInvoiceLine[]; currency: string } | undefined,
): { line: ManualInvoiceLine; currency: string } | undefined {
  const kept = saved?.lines.find(
    (line) =>
      line.productId === request.productId &&
      optionsKey(line.options) === optionsKey(request.options),
  );
  if (kept && saved) {
    return {
      line: {
        ...request,
        description: kept.description,
        unitAmount: kept.unitAmount,
      },
      currency: saved.currency,
    };
  }
  if (!product) return undefined;
  const { price, selectedOption, selectedBundleChoices, extraSeats, custom } =
    resolveProductConfiguration(product, request.options);
  let description = [product.name, selectedOption?.name]
    .filter(Boolean)
    .join(" — ");
  if (selectedBundleChoices.length) {
    const addOns = selectedBundleChoices.map(({ choice }) => choice.name);
    description += `, ${addOns.join(", ")}`;
  }
  if (extraSeats) {
    description += ` (+${extraSeats} ${product.extraSeatLabel || defaultExtraSeatLabel})`;
  }
  return {
    line: {
      ...request,
      options: custom as Record<string, string>,
      description,
      unitAmount: price,
    },
    currency: product.currency.toUpperCase(),
  };
}
