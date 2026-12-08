"use client";

import { useEffect, useState } from "react";
import { MultiSelectDropdown } from "./MultiSelectDropdown";
import { Alert, Select } from "./ui";
import type { ProductPaymentMethodsResponse } from "./ProductPaymentMethods.types";

/** Saves on its own, apart from the rest of the product form. */
export function ProductPaymentMethods({ productId }: { productId: string }) {
  const url = `/api/products/${encodeURIComponent(productId)}/payments`;
  const [data, setData] = useState<ProductPaymentMethodsResponse>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetch(url)
      .then(async (response) => {
        const loaded = (await response.json()) as ProductPaymentMethodsResponse;
        if (!response.ok) throw new Error(loaded.error);
        if (active) setData(loaded);
      })
      .catch(() => {
        if (active) setError("Could not load payment methods");
      });
    return () => {
      active = false;
    };
  }, [url]);

  async function save(custom: string[] | null) {
    if (!data) return;
    const previous = data;
    setData({ ...data, custom });
    setError(null);
    const response = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ methods: custom }),
    }).catch(() => undefined);
    if (!response?.ok) {
      setData(previous);
      setError("Could not save payment methods");
    }
  }

  if (!data) return error ? <Alert>{error}</Alert> : null;
  const available = data.methods.filter(
    (method) => method.configured || data.custom?.includes(method.id)
  );

  return (
    <div className="space-y-3">
      <Select
        label="Payment methods"
        name="paymentSource"
        value={data.custom ? "custom" : "store"}
        onValueChange={(value) => {
          if (value === "store") return void save(null);
          const start = data.storeMethods.length
            ? data.storeMethods
            : available.map((method) => method.id).slice(0, 1);
          void save(start);
        }}
        options={[
          { value: "store", label: "Use store settings" },
          { value: "custom", label: "Choose for this product" },
        ]}
      />
      {data.custom && (
        <MultiSelectDropdown
          label="Methods for this product"
          name="productPaymentMethods"
          values={data.custom}
          options={available.map((method) => ({
            value: method.id,
            label: method.name,
          }))}
          placeholder="Choose methods"
          onChange={(next) => {
            // At least one stays selected.
            if (next.length) void save(next);
          }}
        />
      )}
      <p className="text-xs leading-5 text-muted">
        Country limits and supported currencies of each method still apply.
      </p>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
