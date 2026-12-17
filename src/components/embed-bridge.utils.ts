import { useEffect } from "react";
import { isEmbedPath } from "@/lib/product-embed.utils";
import { pagePath } from "@/lib/store-mode.utils";
import type { EmbedMessage } from "./embed-bridge.types";

/** The seller's site, known once their script answers. */
let hostOrigin: string | undefined;
let waiting: EmbedMessage[] = [];

/** Browser only. */
export function isEmbedPage() {
  return isEmbedPath(window.location.pathname);
}

/** The order's page, kept in the box when the checkout is embedded. */
export function successPagePath(orderId: string) {
  const path = isEmbedPage() ? "/embed/checkout/success" : "/checkout/success";
  return pagePath(`${path}?orderId=${encodeURIComponent(orderId)}`);
}

function post(message: EmbedMessage, origin: string) {
  window.parent.postMessage({ source: "paymug-embed", ...message }, origin);
}

export function sendToHost(message: EmbedMessage) {
  if (window.parent === window) return;
  if (hostOrigin) post(message, hostOrigin);
  else waiting.push(message);
}

/** Says hello to `embed.js`. Returns the cleanup. */
export function connectToHost() {
  function onMessage(event: MessageEvent) {
    if (event.source !== window.parent) return;
    if (event.data?.source !== "paymug-host" || hostOrigin) return;
    hostOrigin = event.origin;
    for (const message of waiting) post(message, hostOrigin);
    waiting = [];
  }
  window.addEventListener("message", onMessage);
  // Carries nothing, so it may go to any origin.
  if (window.parent !== window) post({ type: "ready" }, "*");
  return () => window.removeEventListener("message", onMessage);
}

/** Moves the seller's whole page. False when this is not an embed. */
export function leaveEmbed(
  url: string,
  fields?: Record<string, string | number>,
) {
  if (!isEmbedPage() || window.parent === window) return false;
  const target = new URL(url, window.location.href);
  // Our own order page stays in the box.
  if (
    target.origin === window.location.origin &&
    isEmbedPath(target.pathname)
  ) {
    return false;
  }
  sendToHost({ type: "navigate", url: target.href, fields });
  return true;
}

/** While true the box covers the seller's whole page. */
export function useEmbedOverlay(open: boolean) {
  useEffect(() => {
    if (!open || !isEmbedPage()) return;
    document.documentElement.classList.add("paymug-overlay");
    sendToHost({ type: "overlay", open: true });
    return () => {
      document.documentElement.classList.remove("paymug-overlay");
      sendToHost({ type: "overlay", open: false });
    };
  }, [open]);
}
