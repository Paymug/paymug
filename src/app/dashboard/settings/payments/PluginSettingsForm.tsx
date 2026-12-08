"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, Input } from "@/components/ui";
import type { PluginSettingsFormProps } from "./page.types";
import { savePluginSettings } from "./payment-provider.utils";

export function PluginSettingsForm({
  plugin,
  onSaved,
}: PluginSettingsFormProps) {
  const [values, setValues] = useState(plugin.settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await savePluginSettings(plugin.id, values);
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
      {error && <Alert>{error}</Alert>}
      {saved && <Alert variant="success">Saved.</Alert>}
      <Button type="submit" disabled={saving}>
        {saving ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
