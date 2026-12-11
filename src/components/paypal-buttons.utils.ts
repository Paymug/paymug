import type {
  PayPalCheckoutDetails,
  PayPalCreatedOrder,
  PayPalNamespace,
} from "./PayPalButtons.types";

let paypalSdkPromise: Promise<PayPalNamespace> | undefined;
let paypalSdkSource: string | undefined;

export function getPayPalNamespace(): PayPalNamespace | undefined {
  return (window as unknown as { paypal?: PayPalNamespace }).paypal;
}

export async function loadPayPalSdk(
  clientId: string,
  currency: string
): Promise<PayPalNamespace> {
  const source = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=${encodeURIComponent(currency.toUpperCase())}&intent=capture&components=buttons`;
  const currentNamespace = getPayPalNamespace();
  const existingScript = document.getElementById(
    "paypal-sdk"
  ) as HTMLScriptElement | null;
  if (
    existingScript?.src === source &&
    typeof currentNamespace?.Buttons === "function"
  ) {
    existingScript.dataset.loaded = "true";
    paypalSdkSource = source;
    return currentNamespace;
  }
  if (
    paypalSdkSource === source &&
    typeof currentNamespace?.Buttons === "function"
  ) {
    return currentNamespace;
  }
  if (paypalSdkPromise && paypalSdkSource === source) {
    return paypalSdkPromise;
  }

  if (existingScript && existingScript.src !== source) {
    existingScript.remove();
    delete (window as unknown as { paypal?: PayPalNamespace }).paypal;
  }

  paypalSdkSource = source;
  paypalSdkPromise = new Promise<PayPalNamespace>((resolve, reject) => {
    const script =
      (document.getElementById("paypal-sdk") as HTMLScriptElement | null) ||
      document.createElement("script");

    const timeout = window.setTimeout(
      () => reject(new Error("PayPal took too long to load. Please reload.")),
      20000
    );

    function resolveNamespace() {
      window.clearTimeout(timeout);
      const paypal = getPayPalNamespace();
      if (!paypal || typeof paypal.Buttons !== "function") {
        reject(new Error("PayPal SDK loaded without the Buttons component"));
        return;
      }
      resolve(paypal);
    }

    if (script.dataset.loaded === "true") {
      resolveNamespace();
      return;
    }

    script.addEventListener("load", resolveNamespace, { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("Failed to load PayPal SDK")),
      { once: true }
    );
    if (!script.id) {
      script.id = "paypal-sdk";
      script.src = source;
      script.async = true;
      script.addEventListener(
        "load",
        () => {
          script.dataset.loaded = "true";
        },
        { once: true }
      );
      document.body.appendChild(script);
    }
  }).catch((error) => {
    paypalSdkPromise = undefined;
    throw error;
  });

  return paypalSdkPromise;
}

let cardFieldsPromise: Promise<PayPalNamespace> | undefined;
let cardFieldsSource: string | undefined;

/**
 * Card fields load apart from the buttons: PayPal builds that script slowly
 * (8-10s when cold), so it must never hold the buttons back.
 */
export function loadPayPalCardFields(
  clientId: string,
  currency: string
): Promise<PayPalNamespace> {
  const source = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=${encodeURIComponent(currency.toUpperCase())}&intent=capture&components=card-fields`;
  if (cardFieldsPromise && cardFieldsSource === source) return cardFieldsPromise;

  const holder = window as unknown as { paypalCards?: PayPalNamespace };
  document.getElementById("paypal-sdk-cards")?.remove();
  delete holder.paypalCards;

  cardFieldsSource = source;
  cardFieldsPromise = new Promise<PayPalNamespace>((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = window.setTimeout(
      () => reject(new Error("PayPal card fields took too long to load")),
      30000
    );
    script.id = "paypal-sdk-cards";
    script.src = source;
    script.async = true;
    script.dataset.namespace = "paypalCards";
    script.addEventListener("load", () => {
      window.clearTimeout(timeout);
      const namespace = holder.paypalCards;
      if (typeof namespace?.CardFields !== "function") {
        reject(new Error("PayPal loaded without card fields"));
        return;
      }
      resolve(namespace);
    });
    script.addEventListener("error", () => {
      window.clearTimeout(timeout);
      reject(new Error("Failed to load PayPal card fields"));
    });
    document.body.appendChild(script);
  }).catch((error) => {
    cardFieldsPromise = undefined;
    throw error;
  });
  return cardFieldsPromise;
}

export async function createCheckoutPayPalOrder(
  checkoutDetails: PayPalCheckoutDetails
): Promise<PayPalCreatedOrder> {
  const response = await fetch("/api/payments/paypal/create-order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...checkoutDetails,
      customerEmail: checkoutDetails.customerEmail?.trim() || undefined,
    }),
  });
  const data = (await response.json()) as {
    error?: string;
    orderId?: string;
    paypalOrderId?: string;
  };
  if (!response.ok || !data.orderId || !data.paypalOrderId) {
    throw new Error(data.error || "Could not create order");
  }
  return {
    orderId: data.orderId,
    paypalOrderId: data.paypalOrderId,
  };
}

export async function captureCheckoutPayPalOrder(
  orderId: string | null,
  paypalOrderId: string,
  customerEmail?: string,
): Promise<string> {
  if (!orderId) throw new Error("Checkout order is missing");
  const response = await fetch("/api/payments/paypal/capture-order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      orderId,
      paypalOrderId,
      customerEmail: customerEmail || undefined,
    }),
  });
  const data = (await response.json()) as {
    error?: string;
    order?: { id?: string };
  };
  if (!response.ok || !data.order?.id) {
    throw new Error(data.error || "Payment capture failed");
  }
  return data.order.id;
}
