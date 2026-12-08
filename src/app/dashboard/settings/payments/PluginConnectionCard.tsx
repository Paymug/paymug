import { Alert } from "@/components/ui";
import type { PluginConnectionCardProps } from "./page.types";

export function PluginConnectionCard({ status }: PluginConnectionCardProps) {
  return (
    <div className="space-y-3 text-sm">
      {status.connected ? (
        <Alert variant="success">Credentials found.</Alert>
      ) : (
        <Alert>
          Missing environment variables: {status.missingEnvVars.join(", ")}
        </Alert>
      )}
      <p className="text-muted">
        Environment variables: {status.requiredEnvVars.join(", ") || "none"}
      </p>
      <p className="break-all text-muted">
        Webhook URL: <code>{status.webhookUrl}</code>
      </p>
    </div>
  );
}
