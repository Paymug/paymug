"use client";

import { useState } from "react";
import { Alert, Button } from "@/components/ui";

export function PluginWebhookTest({ pluginId }: { pluginId: string }) {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string }>();

  async function runTest() {
    setTesting(true);
    setResult(undefined);
    try {
      const response = await fetch(
        `/api/payments/plugins/${encodeURIComponent(pluginId)}/settings`,
        { method: "POST" },
      );
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      setResult({
        ok: response.ok && Boolean(data.ok),
        message: data.message || data.error || "Could not run the test",
      });
    } catch {
      setResult({ ok: false, message: "Could not run the test" });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" onClick={runTest} disabled={testing}>
        {testing ? "Testing…" : "Send test payment"}
      </Button>
      {result && (
        <Alert variant={result.ok ? "success" : undefined}>
          {result.message}
        </Alert>
      )}
    </div>
  );
}
