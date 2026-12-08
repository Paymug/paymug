"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Input } from "./ui";

/** Saves on its own, apart from the rest of the product form. */
export function ProductCurrencyPrices({ productId }: { productId: string }) {
  const url = `/api/products/${encodeURIComponent(productId)}/currencies`;
  const [rates, setRates] = useState<Array<{ code: string; rate: number }>>();
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetch(url)
      .then(async (response) => {
        const data = (await response.json()) as {
          rates: Array<{ code: string; rate: number }>;
          prices: Record<string, number>;
        };
        if (!response.ok) throw new Error();
        if (!active) return;
        setRates(data.rates);
        setValues(
          Object.fromEntries(
            Object.entries(data.prices).map(([code, price]) => [
              code,
              String(price / 100),
            ]),
          ),
        );
      })
      .catch(() => {
        if (active) setError("Could not load currencies");
      });
    return () => {
      active = false;
    };
  }, [url]);

  async function save() {
    setError(null);
    const prices = Object.fromEntries(
      Object.entries(values)
        .map(([code, value]) => [code, Math.round(Number(value) * 100)] as const)
        .filter(([, price]) => price > 0),
    );
    const response = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prices }),
    }).catch(() => undefined);
    if (!response?.ok) setError("Could not save prices");
  }

  if (!rates) return error ? <Alert>{error}</Alert> : null;

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">Prices in other currencies</p>
      {rates.map(({ code }) => (
        <Input
          key={code}
          label={code}
          name={`price-${code}`}
          type="number"
          min="0"
          step="any"
          value={values[code] || ""}
          placeholder="Automatic from rate"
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              [code]: event.target.value,
            }))
          }
          onBlur={() => void save()}
        />
      ))}
      <p className="text-xs leading-5 text-muted">
        {rates.length ? "Leave empty to use the rate. " : ""}
        <Link href="/dashboard/settings/payments/currency" className="underline">
          {rates.length ? "Edit currencies" : "Add a currency"}
        </Link>
      </p>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
