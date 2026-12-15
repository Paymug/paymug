import { Alert } from "@/components/ui";
import { PluginWebhookSetup } from "./PluginWebhookSetup";
import { PluginWebhookTest } from "./PluginWebhookTest";
import type { PluginConnectionCardProps } from "./page.types";

export function PluginConnectionCard({
  status,
  setupSteps,
  testPluginId,
  pluginId,
  mode,
  onSaved,
}: PluginConnectionCardProps) {
  return (
    <div className="space-y-3 text-sm">
      {status.missingEnvVars.length === 0 ? (
        <Alert variant="success">Credentials found.</Alert>
      ) : (
        <Alert>
          {status.envReady
            ? "Automatic payment confirmation is off. Missing"
            : "Missing environment variables"}
          : {status.missingEnvVars.join(", ")}
        </Alert>
      )}
      {status.missingSettings.length > 0 && (
        <Alert>
          Fill in first: {status.missingSettings.join(", ")}
        </Alert>
      )}
      <p className="text-muted">
        Environment variables: {status.requiredEnvVars.join(", ") || "none"}
      </p>
      {status.optionalEnvVars.length > 0 && (
        <p className="text-muted">
          Optional: {status.optionalEnvVars.join(", ")}
        </p>
      )}
      <p className="break-all text-muted">
        Webhook URL: <code>{status.webhookUrl}</code>
      </p>
      {setupSteps.length > 0 && (
        <ol className="list-decimal space-y-1 pl-5 text-muted">
          {setupSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {status.canSetupWebhook && (
        <PluginWebhookSetup
          pluginId={pluginId}
          mode={mode}
          status={status}
          onSaved={onSaved}
        />
      )}
      {testPluginId && <PluginWebhookTest pluginId={testPluginId} />}
    </div>
  );
}
