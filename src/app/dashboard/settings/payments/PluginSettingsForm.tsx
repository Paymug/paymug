"use client";

import { useMemo, useState, type FormEvent } from "react";
import { MultiSelectDropdown } from "@/components/MultiSelectDropdown";
import { Alert, Button, Input, Select } from "@/components/ui";
import { listCountryOptions } from "@/lib/payment-countries.utils";
import type { PluginSettingsFormProps } from "./page.types";
import { savePluginSettings } from "./payment-provider.utils";

export function PluginSettingsForm({
  plugin,
  onSaved,
}: PluginSettingsFormProps) {
  const [values, setValues] = useState(plugin.settings);
  const [countryRule, setCountryRule] = useState(plugin.countryRule);
  const countryOptions = useMemo(() => listCountryOptions(), []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await savePluginSettings(plugin.id, { ...values, countryRule });
      await onSaved();
      setSaved(true);
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Could not save"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {plugin.fields.map((field) => (
        <div key={field.key}>
          <Input
            name={field.key}
            label={field.required ? field.label : `${field.label} (optional)`}
            placeholder={field.placeholder}
            required={field.required}
            maxLength={500}
            value={values[field.key] || ""}
            onChange={(event) =>
              setValues({ ...values, [field.key]: event.target.value })
            }
          />
          {field.help && (
            <p className="mt-1 text-sm text-muted">{field.help}</p>
          )}
        </div>
      ))}
      <Select
        label="Which buyers see this"
        name="countryMode"
        value={countryRule.mode}
        onValueChange={(mode) =>
          setCountryRule({
            ...countryRule,
            mode: mode === "only" ? "only" : "except",
          })
        }
        options={[
          { value: "except", label: "All countries except selected" },
          { value: "only", label: "Only selected countries" },
        ]}
      />
      <div>
        <MultiSelectDropdown
          searchable
          label="Countries"
          name="countries"
          values={countryRule.countries}
          options={countryOptions}
          placeholder={
            countryRule.mode === "only"
              ? "None selected, so no buyer sees it"
              : "None selected, so every buyer sees it"
          }
          onChange={(countries) =>
            setCountryRule({ ...countryRule, countries })
          }
        />
        <p className="mt-1 text-sm text-muted">
          Based on the buyer&apos;s internet location.
        </p>
      </div>
      {error && <Alert>{error}</Alert>}
      {saved && <Alert variant="success">Saved.</Alert>}
      <Button type="submit" disabled={saving}>
        {saving ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
