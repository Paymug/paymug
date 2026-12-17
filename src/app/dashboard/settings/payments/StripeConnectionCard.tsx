"use client";

import { isRemembered, useRemembered } from "@/lib/page-memory";
import { Skeleton } from "@/components/Skeleton";
import { useEffect, useState } from "react";
import { badgeBaseClass, badgeVariantClasses } from "@/components/ui.styles";
import { Alert, Button } from "@/components/ui";
import type {
  StripeConnectionCardProps,
  StripeConnectionResponse,
} from "./page.types";
import {
  fetchStripeConnection,
  registerStripeDomain,
} from "./stripe-connection.utils";

function EnvVarList({
  title,
  names,
}: {
  title: string;
  names: string[];
}) {
  if (names.length === 0) return null;
  return (
    <div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <ul className="mt-2 list-inside list-disc space-y-1">
        {names.map((name) => (
          <li key={name}>
            <code className="rounded bg-[#f5f5f8] px-1.5 py-0.5 font-mono text-xs">
              {name}
            </code>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StripeConnectionCard({
  mode,
  onStatusChange,
}: StripeConnectionCardProps) {
  const [connection, setConnection] = useRemembered<StripeConnectionResponse | null>(
    `stripe:${mode}`,
    null,
  );
  const [loading, setLoading] = useState(
    () => !isRemembered(`stripe:${mode}`),
  );
  const [error, setError] = useState<string | null>(null);
  const [domain, setDomain] = useState<{ busy?: boolean; text?: string; error?: string }>({});

  async function registerDomain() {
    setDomain({ busy: true });
    try {
      const registered = await registerStripeDomain(mode);
      setDomain({ text: `${registered} is registered with Stripe.` });
    } catch (domainError) {
      setDomain({ error: (domainError as Error).message });
    }
  }

  useEffect(() => {
    let active = true;
    setLoading(!isRemembered(`stripe:${mode}`));
    setError(null);
    void fetchStripeConnection(mode)
      .then((data) => {
        if (!active) return;
        setConnection(data);
        onStatusChange?.(Boolean(data.connected));
      })
      .catch((loadError) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load Stripe configuration"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, onStatusChange, setConnection]);

  if (loading) {
    return (
      <div className="p-1 sm:p-2">
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    );
  }

  const missing = connection?.missingEnvVars ?? [];
  const configured = connection?.configuredEnvVars ?? [];

  return (
    <div className="p-1 sm:p-2">
      {error && (
        <p className="rounded-lg bg-[#fdf0f0] px-3 py-2 text-sm text-[#b3403a]">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-border bg-background px-4 py-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <p className="font-medium text-foreground">
            Stripe {mode} credentials
          </p>
          <span
            className={`${badgeBaseClass} ${
              connection?.connected
                ? badgeVariantClasses.success
                : badgeVariantClasses.warning
            }`}
          >
            {connection?.connected ? "Configured" : "Not configured"}
          </span>
        </div>
        <p className="mt-1">
          <span className="text-foreground">Webhook:</span>{" "}
          {connection?.webhookConfigured ? (
            <span className="font-medium text-[#178f55]">Configured</span>
          ) : (
            <span className="font-medium text-[#b3403a]">
              Requires STRIPE_{mode.toUpperCase()}_WEBHOOK_SECRET
            </span>
          )}
        </p>
        {connection?.webhookUrl && (
          <p className="mt-1 break-all text-muted">
            <span className="text-foreground">Endpoint:</span>{" "}
            <code className="font-mono text-xs">{connection.webhookUrl}</code>
          </p>
        )}
        <p className="mt-1 text-muted">
          <span className="text-foreground">Events:</span>{" "}
          <code className="font-mono text-xs">
            checkout.session.completed, checkout.session.async_payment_succeeded,
            checkout.session.async_payment_failed, invoice.paid,
            invoice.payment_failed, customer.subscription.updated,
            customer.subscription.deleted
          </code>
          . The invoice and subscription events keep recurring subscriptions in
          sync.
        </p>
      </div>

      <div className="mt-6 rounded-xl border border-border bg-background px-4 py-3 text-sm">
        <p className="font-medium text-foreground">Card form on your page</p>
        <p className="mt-1 text-muted">
          Optional. Set{" "}
          <code className="font-mono text-xs">
            {connection?.publishableKeyEnvVar ??
              `STRIPE_${mode.toUpperCase()}_PUBLISHABLE_KEY`}
          </code>{" "}
          (<code className="font-mono text-xs">pk_{mode === "live" ? "live" : "test"}_…</code>
          ), then choose &quot;Card form&quot; under How it opens.{" "}
          {connection?.publishableKeyConfigured ? (
            <span className="font-medium text-[#178f55]">Key is set.</span>
          ) : (
            <span className="font-medium text-[#b3403a]">Key is not set.</span>
          )}
        </p>
        <p className="mt-2 text-muted">
          For Apple Pay and Google Pay, register this site with Stripe once per
          mode. Apple Pay also needs Safari with a card in Wallet; Google Pay
          needs Chrome with a saved card.
        </p>
        <div className="mt-2">
          <Button
            type="button"
            variant="outline"
            disabled={!connection?.connected || domain.busy}
            onClick={registerDomain}
          >
            {domain.busy ? "Registering…" : "Register this site for wallets"}
          </Button>
        </div>
        {domain.text && <div className="mt-2"><Alert variant="success">{domain.text}</Alert></div>}
        {domain.error && <div className="mt-2"><Alert>{domain.error}</Alert></div>}
      </div>

      <div className="mt-6 rounded-xl border border-border bg-background p-4 text-sm text-muted">
        <p className="font-medium text-foreground">
          Configure credentials in the environment
        </p>
        <p className="mt-1 leading-relaxed">
          Payment credentials are read from environment variables, so they are
          never saved to the database. Set the variables below for this mode,
          then restart the deployment.
        </p>
        <div className="mt-4 space-y-4">
          <EnvVarList title="Set" names={configured} />
          <EnvVarList title="Missing" names={missing} />
        </div>
      </div>
    </div>
  );
}
