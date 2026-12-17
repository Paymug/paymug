import type { PayPalMode } from "@/lib/types";
import type { ReactNode } from "react";
import type { PluginSettingField, TypicalFee } from "@paymug/plugin-sdk";
import type { CheckoutDisplay } from "@/lib/checkout-display.types";
import type { ProviderFee } from "@/lib/product-pricing.types";
import type {
  CountryRule,
  PaymentMethodOption,
} from "@/lib/payment-methods.types";

export interface PaymentProviderResponse {
  /** Methods the store offers. */
  enabled: string[];
  methods?: PaymentMethodOption[];
  /** Payment provider plugins in this build. Only returned when loading. */
  plugins?: PluginProvider[];
  error?: string;
}

export interface PayPalWebhookSetupResponse {
  webhookId?: string;
  webhookUrl: string;
  webhookStatus: "active" | "manual_required" | "error";
  webhookError?: string;
  eventTypes?: string[];
  reconciliation?: {
    checked: number;
    reconciled: number;
    failed: number;
  };
  error?: string;
}

export interface PayPalConnectionResponse {
  connected: boolean;
  clientId?: string;
  mode: PayPalMode;
  connectedAt?: string;
  webhookId?: string;
  webhookUrl?: string;
  webhookStatus?:
    | "not_configured"
    | "active"
    | "manual_required"
    | "error";
  webhookError?: string;
  requiredEnvVars?: string[];
  configuredEnvVars?: string[];
  missingEnvVars?: string[];
  error?: string;
}

export interface StripeConnectionResponse {
  connected: boolean;
  accountId?: string;
  mode: PayPalMode;
  connectedAt?: string;
  webhookConfigured?: boolean;
  /** For the on-page card form. Optional. */
  publishableKeyConfigured?: boolean;
  publishableKeyEnvVar?: string;
  webhookUrl?: string;
  requiredEnvVars?: string[];
  configuredEnvVars?: string[];
  missingEnvVars?: string[];
  error?: string;
}

export interface StripeConnectionCardProps {
  mode: PayPalMode;
  onStatusChange?(connected: boolean): void;
}

export interface PayPalConnectionCardProps {
  mode: PayPalMode;
  onStatusChange?(connected: boolean): void;
}

export interface PaymentSetupSectionProps {
  stepNumber: number;
  title: string;
  description: string;
  complete: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}

export interface PluginProviderStatus {
  connected: boolean;
  envReady: boolean;
  missingSettings: string[];
  optionalEnvVars: string[];
  requiredEnvVars: string[];
  missingEnvVars: string[];
  canSetupWebhook: boolean;
  webhookSecretSaved: boolean;
  webhookUrl: string;
}

export interface PluginProvider {
  id: string;
  name: string;
  label: string;
  sandbox: PluginProviderStatus;
  live: PluginProviderStatus;
  fields: PluginSettingField[];
  settings: Record<string, string>;
  setupSteps: string[];
  canTestWebhook: boolean;
  countryRule: CountryRule;
}

export interface PaymentMethodListProps {
  methods: PaymentMethodOption[];
  enabled: string[];
  saving: boolean;
  onChange(enabled: string[]): void;
}

export interface PluginConnectionCardProps {
  status: PluginProviderStatus;
  setupSteps: string[];
  /** Set to offer a webhook test for this plugin. Sandbox only. */
  testPluginId?: string;
  pluginId: string;
  mode: "sandbox" | "live";
  onSaved(): Promise<void>;
}

export interface PluginSettingsFormProps {
  plugin: PluginProvider;
  onSaved(): Promise<void>;
}

export interface ProviderSetupProps {
  id: string;
  name: string;
}

export interface TransactionFeeFormProps {
  id: string;
  name: string;
}

export interface ProviderFeeResponse {
  /** Unset when the provider follows the store fee. */
  fee?: ProviderFee;
  typical?: TypicalFee;
  currency: string;
  /** Unset when nothing is saved. */
  display?: CheckoutDisplay;
  /** Empty when the provider has no choice to make. */
  displayOptions: CheckoutDisplay[];
  error?: string;
}

export interface CheckoutDisplayFormProps {
  id: string;
  name: string;
}
