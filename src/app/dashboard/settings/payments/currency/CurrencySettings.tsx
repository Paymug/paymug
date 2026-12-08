"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Button, Input, Select, Spinner } from "@/components/ui";
import { getCurrencyLabel, isCurrencyCode } from "@/lib/currency.utils";

interface Row {
  code: string;
  rate: string;
}

export function CurrencySettings() {
  const [storeCurrency, setStoreCurrency] = useState<string>();
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();

  useEffect(() => {
    void fetch("/api/settings/currency")
      .then(async (response) => {
        const data = (await response.json()) as {
          storeCurrency: string;
          rates: Array<{ code: string; rate: number }>;
        };
        if (!response.ok) throw new Error();
        setStoreCurrency(data.storeCurrency);
        setRows(
          data.rates.map(({ code, rate }) => ({ code, rate: String(rate) })),
        );
      })
      .catch(() =>
        setMessage({ ok: false, text: "Could not load currencies" }),
      );
  }, []);

  /** Every currency not already in the table, plus this row's own. */
  function currencyOptions(current: string) {
    const taken = new Set([storeCurrency, ...rows.map((row) => row.code)]);
    const codes = Intl.supportedValuesOf("currency").filter(
      (code) => code === current || !taken.has(code),
    );
    if (current && !codes.includes(current)) codes.unshift(current);
    return [
      { value: "", label: "Choose currency", disabled: true },
      ...codes.map((code) => ({ value: code, label: getCurrencyLabel(code) })),
    ];
  }

  /** Lets the seller add a code the list does not have. */
  function typedCurrency(query: string) {
    const code = query.trim().toUpperCase();
    const known = Intl.supportedValuesOf("currency");
    return isCurrencyCode(code) &&
      !known.includes(code) &&
      code !== storeCurrency &&
      !rows.some((row) => row.code === code)
      ? { value: code, label: `Add "${code}"` }
      : undefined;
  }

  function change(index: number, patch: Partial<Row>) {
    setMessage(undefined);
    setRows((current) =>
      current.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  async function save() {
    setSaving(true);
    setMessage(undefined);
    try {
      const response = await fetch("/api/settings/currency", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rates: rows.map(({ code, rate }) => ({ code, rate: Number(rate) })),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error);
      setMessage({ ok: true, text: "Currencies saved." });
    } catch (error) {
      setMessage({
        ok: false,
        text: error instanceof Error && error.message
          ? error.message
          : "Could not save currencies",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <p className="py-6 text-sm text-[#74748f]">
        Used when a payment method only takes another currency, such as bank
        transfer in VND.
      </p>
      <section className="space-y-4 rounded-2xl border border-[#e8e8ee] bg-white p-6">
        {!storeCurrency ? (
          !message && <Spinner className="h-5 w-5" />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f7f7f8] px-4 py-3 text-sm">
              <span>
                <span className="text-muted">Default currency: </span>
                <span className="font-semibold">
                  {getCurrencyLabel(storeCurrency)}
                </span>
              </span>
              <Link href="/dashboard/settings/store" className="underline">
                Change in Store
              </Link>
            </div>
            {rows.length > 0 && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted">
                    <th className="pb-2 font-medium">Currency</th>
                    <th className="pb-2 font-medium">1 {storeCurrency} equals</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={index}>
                      <td className="py-1 pr-3">
                        <Select
                          ariaLabel="Currency"
                          name={`code-${index}`}
                          value={row.code}
                          options={currencyOptions(row.code)}
                          searchable
                          searchPlaceholder="Search or type a code"
                          createOption={typedCurrency}
                          onValueChange={(code) => change(index, { code })}
                        />
                      </td>
                      <td className="py-1 pr-3">
                        <Input
                          aria-label={`Rate for ${row.code || "currency"}`}
                          name={`rate-${index}`}
                          type="number"
                          min="0"
                          step="any"
                          value={row.rate}
                          placeholder="26000"
                          onChange={(event) =>
                            change(index, { rate: event.target.value })
                          }
                        />
                      </td>
                      <td className="py-1 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setMessage(undefined);
                            setRows((current) =>
                              current.filter((_, i) => i !== index),
                            );
                          }}
                        >
                          Remove
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setRows((current) => [...current, { code: "", rate: "" }])
                }
              >
                Add currency
              </Button>
              <Button type="button" onClick={save} disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
            <p className="text-xs leading-5 text-muted">
              Rates do not update by themselves. Each product can set its own
              price in these currencies.
            </p>
          </>
        )}
        {message && (
          <Alert variant={message.ok ? "success" : undefined}>
            {message.text}
          </Alert>
        )}
      </section>
    </>
  );
}
