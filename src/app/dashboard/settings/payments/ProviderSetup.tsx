"use client";

import { isRemembered, useRemembered } from "@/lib/page-memory";
import { ListSkeleton } from "@/components/Skeleton";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui";
import type { PluginProvider, ProviderSetupProps } from "./page.types";
import { PluginConnectionCard } from "./PluginConnectionCard";
import { PluginSettingsForm } from "./PluginSettingsForm";
import { PayPalConnectionCard } from "./PayPalConnectionCard";
import { StripeConnectionCard } from "./StripeConnectionCard";
import { PaymentSetupSection } from "./PaymentSetupSection";
import { CheckoutDisplayForm } from "./CheckoutDisplayForm";
import { TransactionFeeForm } from "./TransactionFeeForm";
import { fetchPaymentProvider } from "./payment-provider.utils";

export function ProviderSetup({ id, name }: ProviderSetupProps) {
  const router = useRouter();
  const builtIn = id === "paypal" || id === "stripe";
  const [plugin, setPlugin] = useRemembered<PluginProvider | undefined>(
    `payment-plugin:${id}`,
    undefined,
  );
  const [loading, setLoading] = useState(
    () => !builtIn && !isRemembered(`payment-plugin:${id}`),
  );
  const [error, setError] = useState<string | null>(null);
  // PayPal and Stripe report their own status from their cards.
  const [connected, setConnected] = useState({ sandbox: false, live: false });
  const onSandboxStatus = useCallback(
    (sandbox: boolean) => setConnected((current) => ({ ...current, sandbox })),
    []
  );
  const onLiveStatus = useCallback(
    (live: boolean) => setConnected((current) => ({ ...current, live })),
    []
  );

  const loadPlugin = useCallback(async () => {
    const data = await fetchPaymentProvider();
    setPlugin(data.plugins?.find((item) => item.id === id));
  }, [id, setPlugin]);

  useEffect(() => {
    if (builtIn) return;
    void loadPlugin()
      .catch((loadError) =>
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load payment provider"
        )
      )
      .finally(() => setLoading(false));
  }, [builtIn, loadPlugin]);

  const reloadPlugins = useCallback(async () => {
    await loadPlugin();
    router.refresh();
  }, [loadPlugin, router]);

  if (loading) {
    return (
      <div className="pt-6">
        <ListSkeleton />
      </div>
    );
  }

  const sandboxComplete = builtIn
    ? connected.sandbox
    : Boolean(plugin?.sandbox.connected);
  const liveComplete = builtIn
    ? connected.live
    : Boolean(plugin?.live.connected);
  const hasSettings = Boolean(plugin);
  const settingsComplete =
    hasSettings && plugin?.sandbox.missingSettings.length === 0;
  return (
    <>
      <p className="py-6 text-sm text-[#74748f]">Keys come from environment variables. Only a webhook secret made by the setup button is saved, encrypted.</p>

      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <section className="overflow-hidden rounded-2xl border border-[#e8e8ee] bg-white">
        {plugin && hasSettings && (
          <PaymentSetupSection
            key="settings"
            stepNumber={1}
            title={`${name} details`}
            description="Payment details and which countries see it."
            complete={settingsComplete}
            defaultOpen={!settingsComplete}
          >
            <PluginSettingsForm plugin={plugin} onSaved={reloadPlugins} />
          </PaymentSetupSection>
        )}

        <PaymentSetupSection
          key="sandbox"
          stepNumber={hasSettings ? 2 : 1}
          title={`${name} sandbox`}
          description="Test checkout and webhook delivery safely."
          complete={sandboxComplete}
          defaultOpen={!sandboxComplete}
        >
          {id === "paypal" ? (
            <PayPalConnectionCard
              mode="sandbox"
              onStatusChange={onSandboxStatus}
            />
          ) : id === "stripe" ? (
            <StripeConnectionCard
              mode="sandbox"
              onStatusChange={onSandboxStatus}
            />
          ) : plugin ? (
            <PluginConnectionCard
              status={plugin.sandbox}
              pluginId={plugin.id}
              mode="sandbox"
              onSaved={reloadPlugins}
              setupSteps={plugin.setupSteps}
              testPluginId={plugin.canTestWebhook ? plugin.id : undefined}
            />
          ) : null}
        </PaymentSetupSection>

        <PaymentSetupSection
          key="live"
          stepNumber={hasSettings ? 3 : 2}
          title={`${name} live`}
          description="Accept production payments from customers."
          complete={liveComplete}
        >
          {id === "paypal" ? (
            <PayPalConnectionCard
              mode="live"
              onStatusChange={onLiveStatus}
            />
          ) : id === "stripe" ? (
            <StripeConnectionCard
              mode="live"
              onStatusChange={onLiveStatus}
            />
          ) : plugin ? (
            <PluginConnectionCard
              status={plugin.live}
              pluginId={plugin.id}
              mode="live"
              onSaved={reloadPlugins}
              setupSteps={plugin.setupSteps}
            />
          ) : null}
        </PaymentSetupSection>

      </section>

      <section className="mt-4 rounded-2xl border border-[#e8e8ee] bg-white p-5 sm:p-6">
        <h2 className="text-base font-medium text-[#333]">Transaction fee</h2>
        <p className="mb-4 mt-1 text-sm text-[#85859d]">
          Optional extra charge for buyers paying with {name}.
        </p>
        <TransactionFeeForm id={id} name={name} />
      </section>
      <CheckoutDisplayForm id={id} name={name} />
    </>
  );
}
