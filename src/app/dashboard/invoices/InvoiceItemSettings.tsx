import { Button, Input, Select } from "@/components/ui";
import {
  canSellExtraSeats,
  defaultExtraSeatLabel,
  extraSeatsCustomKey,
  maxExtraSeats,
} from "@/lib/extra-seats";
import type { InvoiceLineProduct } from "@/lib/manual-invoices.types";
import {
  productBundleCustomKeyPrefix,
  productOptionCustomKey,
} from "@/lib/product-configurations";
import type { InvoiceLineDraft } from "./invoices.types";

/** One item's product and choices, shown in place of the side panel. */
export function InvoiceItemSettings({
  line,
  savedName,
  products,
  onChange,
  onBack,
  onRemove,
}: {
  line: InvoiceLineDraft;
  /** Shown when the product was deleted after the invoice was saved. */
  savedName?: string;
  products: InvoiceLineProduct[];
  onChange(line: InvoiceLineDraft): void;
  onBack(): void;
  onRemove(): void;
}) {
  const product = products.find((item) => item.id === line.productId);
  const setOption = (key: string, value: string) =>
    onChange({ ...line, options: { ...line.options, [key]: value } });
  const productOptions = [
    { value: "", label: "Pick a product" },
    ...products.map((item) => ({ value: item.id, label: item.name })),
  ];
  if (line.productId && !product) {
    productOptions.push({
      value: line.productId,
      label: savedName || "Deleted product",
    });
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="text-sm font-medium text-[#696978] hover:underline"
      >
        ← Back
      </button>
      <Select
        label="Product"
        searchable
        menuClassName="w-full max-w-full"
        value={line.productId}
        options={productOptions}
        onValueChange={(productId) =>
          onChange({ ...line, productId, options: {} })
        }
      />
      {product && product.options.length > 0 && (
        <Select
          label="Variant"
          menuClassName="w-full max-w-full"
          value={line.options[productOptionCustomKey] || product.options[0].id}
          options={product.options.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
          onValueChange={(value) => setOption(productOptionCustomKey, value)}
        />
      )}
      {product?.bundles.map((bundle) => {
        const key = `${productBundleCustomKeyPrefix}${bundle.id}`;
        const chosen = (line.options[key] || "").split(",").filter(Boolean);
        if (bundle.selectionMode === "single") {
          return (
            <Select
              key={bundle.id}
              label={bundle.name}
              menuClassName="w-full max-w-full"
              value={chosen[0] || ""}
              options={[
                { value: "", label: "None" },
                ...bundle.choices.map((choice) => ({
                  value: choice.id,
                  label: choice.name,
                })),
              ]}
              onValueChange={(value) => setOption(key, value)}
            />
          );
        }
        return (
          <fieldset key={bundle.id} className="space-y-2 text-sm">
            <legend className="mb-1 font-medium">{bundle.name}</legend>
            {bundle.choices.map((choice) => (
              <label key={choice.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={chosen.includes(choice.id)}
                  onChange={(event) =>
                    setOption(
                      key,
                      (event.target.checked
                        ? [...chosen, choice.id]
                        : chosen.filter((id) => id !== choice.id)
                      ).join(","),
                    )
                  }
                />
                {choice.name}
              </label>
            ))}
          </fieldset>
        );
      })}
      {product && canSellExtraSeats(product) && (
        <Input
          label={product.extraSeatLabel || defaultExtraSeatLabel}
          name="extraSeats"
          type="number"
          min="0"
          max={maxExtraSeats}
          step="1"
          value={line.options[extraSeatsCustomKey] || "0"}
          onChange={(event) =>
            setOption(extraSeatsCustomKey, event.target.value)
          }
        />
      )}
      <Input
        label="Quantity"
        name="quantity"
        type="number"
        min="1"
        step="1"
        value={line.quantity}
        onChange={(event) =>
          onChange({ ...line, quantity: event.target.value })
        }
      />
      <div className="flex items-center justify-between gap-3">
        <Button type="button" onClick={onBack}>
          Done
        </Button>
        <button
          type="button"
          onClick={onRemove}
          className="text-xs font-semibold text-red-600"
        >
          Remove product
        </button>
      </div>
    </div>
  );
}
