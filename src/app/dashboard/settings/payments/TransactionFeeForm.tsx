"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Input, Select } from "@/components/ui";
import type { ProviderFeeResponse, TransactionFeeFormProps } from "./page.types";
import {
  fetchProviderFee,
  savePluginSettings,
} from "./payment-provider.utils";

const toText = (hundredths: number) => String(hundredths / 100);
const toHundredths = (text: string) => Math.round(Number(text || 0) * 100);

export function TransactionFeeForm({ id, name }: TransactionFeeFormProps) {
  const [data, setData] = useState<ProviderFeeResponse>();
  const [type, setType] = useState("store");
  const [percent, setPercent] = useState("0");
  const [fixed, setFixed] = useState("0");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void fetchProviderFee(id)
      .then((loaded) => {
        setData(loaded);
        setType(loaded.fee?.type ?? "store");
        setPercent(toText(loaded.fee?.percent ?? 0));
        setFixed(toText(loaded.fee?.fixed ?? 0));
      })
      .catch((loadError) => setError((loadError as Error).message));
  }, [id]);

  function changeType(next: string) {
    setType(next);
    setSaved(false);
    if (next === "flat") return setFixed(toText(data?.fee?.fixed ?? 0));
    if (next !== "provider") return;
    const rate = data?.fee?.type === "provider" ? data.fee : data?.typical;
    // A typical fixed part in another currency would be the wrong amount.
    const sameCurrency =
      rate && (!("currency" in rate) || rate.currency === data?.currency);
    setPercent(toText(rate?.percent ?? 0));
    setFixed(toText(sameCurrency ? rate.fixed : 0));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const fee =
        type === "store"
          ? null
          : {
              type,
              percent: toHundredths(percent),
              fixed: toHundredths(fixed),
            };
      await savePluginSettings(id, { fee });
      setSaved(true);
    } catch (saveError) {
      setError((saveError as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!data) return error ? <Alert>{error}</Alert> : null;

  return (
    <form onSubmit={submit} className="space-y-4">
      <Select
        label="Fee the buyer pays"
        name="feeType"
        value={type}
        onValueChange={changeType}
        options={[
          { value: "store", label: "Use the store fee" },
          { value: "provider", label: `What ${name} charges` },
          { value: "flat", label: "Flat fee" },
        ]}
      />
      {type === "provider" && (
        <>
          <Input
            label="Percent"
            name="feePercent"
            type="number"
            min="0"
            max="50"
            step="0.01"
            value={percent}
            onChange={(event) => setPercent(event.target.value)}
          />
          <p className="text-sm text-muted">
            Check your own rate with {name}. The fee is raised enough that you
            receive the full price.
          </p>
        </>
      )}
      {type !== "store" && (
        <Input
          label={`${type === "flat" ? "Amount" : "Plus per payment"} (${data.currency})`}
          name="feeFixed"
          type="number"
          min="0"
          step="0.01"
          value={fixed}
          onChange={(event) => setFixed(event.target.value)}
        />
      )}
      {error && <Alert>{error}</Alert>}
      {saved && <Alert variant="success">Saved.</Alert>}
      <Button type="submit" disabled={saving}>
        {saving ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
