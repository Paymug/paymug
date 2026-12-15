"use client";

import { useState } from "react";
import { Alert, Button } from "@/components/ui";
import type { PluginConnectionCardProps } from "./page.types";

export function PluginWebhookSetup({
  pluginId,
  mode,
  status,
  onSaved,
}: Pick<
  PluginConnectionCardProps,
  "pluginId" | "mode" | "status" | "onSaved"
>) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const done = status.webhookSecretSaved;

  async function setUp() {
    setSaving(true);
    setError(undefined);
    try {
      const response = await fetch(
        `/api/payments/plugins/${encodeURIComponent(pluginId)}/settings`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode }),
        },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error);
      await onSaved();
    } catch (setupError) {
      setError(
        (setupError as Error).message || "Could not set up the webhook",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2">
      {done && <Alert variant="success">Webhook set up.</Alert>}
      <Button type="button" onClick={setUp} disabled={saving}>
        {saving
          ? "Setting up…"
          : done
            ? "Set up webhook again"
            : "Set up webhook"}
      </Button>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
