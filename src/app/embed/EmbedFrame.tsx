"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { connectToHost, sendToHost } from "@/components/embed-bridge.utils";
import { isSandboxPath, modePath } from "@/lib/store-mode.utils";

/** Keeps the seller's box as tall as the page inside it. */
export function EmbedFrame({ children }: { children: React.ReactNode }) {
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const { pathname, search } = window.location;
    // A bank can send the buyer back here outside the box.
    if (window.parent === window && pathname.includes("/embed/checkout/")) {
      const mode = isSandboxPath(pathname) ? "sandbox" : "live";
      window.location.replace(modePath(mode, `/checkout/success${search}`));
      return;
    }
    const root = document.documentElement;
    root.classList.add("paymug-embed");
    const disconnect = connectToHost();
    const observer = new ResizeObserver(() => {
      // While a pop-up covers the page, this size means nothing.
      if (root.classList.contains("paymug-overlay")) return;
      const height = content.current?.getBoundingClientRect().height;
      if (height) sendToHost({ type: "height", height: Math.ceil(height) });
    });
    if (content.current) observer.observe(content.current);
    return () => {
      observer.disconnect();
      disconnect();
      root.classList.remove("paymug-embed");
    };
  }, []);

  /** Another site cannot load inside the box, so its links get their own tab. */
  function openOutside(event: MouseEvent) {
    const link = (event.target as HTMLElement).closest("a");
    if (!link || link.target || link.origin === window.location.origin) return;
    link.target = "_blank";
    link.rel = "noopener";
  }

  return (
    <div
      ref={content}
      onClickCapture={openOutside}
      className="paymug-embed-content p-px"
    >
      {children}
    </div>
  );
}
