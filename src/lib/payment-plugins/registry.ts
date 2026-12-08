import { paymentProviderPlugins } from "@/generated/payment-plugins";

export function listPaymentPlugins() {
  return paymentProviderPlugins;
}

export function getPaymentPlugin(id: string) {
  return paymentProviderPlugins.find((plugin) => plugin.id === id);
}

export function getGatewayName(gateway: string): string {
  if (gateway === "paypal") return "PayPal";
  if (gateway === "stripe") return "Stripe";
  return getPaymentPlugin(gateway)?.name || gateway;
}
