"use client";

import { useEffect, useRef, useState } from "react";
import { buildEmbedSnippet } from "@/lib/product-embed.utils";
import type { ProductEmbedSectionProps } from "./ProductEmbedSection.types";
import { Alert, Button } from "./ui";
import { labelClass } from "./ui.styles";

/** The code that puts this product's checkout on another website. */
export function ProductEmbedSection({
  product,
  environment,
  published,
  origin,
}: ProductEmbedSectionProps) {
  // Unknown only when the store has no address set: this page's will do.
  const [pageOrigin] = useState(() =>
    typeof window === "undefined" ? "" : window.location.origin,
  );
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState(false);
  const previewBox = useRef<HTMLDivElement>(null);
  const code = buildEmbedSnippet({
    origin: origin ?? pageOrigin,
    product,
    environment,
  });

  // The preview loads from this page's own address, so it works before the
  // store's domain does.
  useEffect(() => {
    const box = previewBox.current;
    if (!preview || !box || !published) return;
    box.replaceChildren();
    const target = document.createElement("div");
    target.dataset.paymugProduct = product;
    target.dataset.paymugPreview = "true";
    if (environment === "sandbox") target.dataset.paymugMode = "sandbox";
    box.appendChild(target);
    const script = document.createElement("script");
    script.src = "/embed.js";
    script.onload = () => window.Paymug?.scan();
    box.appendChild(script);
    return () => box.replaceChildren();
  }, [preview, published, product, environment]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The code can still be selected and copied by hand.
    }
  }

  return (
    <div className="space-y-3">
      <p className={labelClass}>Embed on your website</p>
      {!published && (
        <Alert variant="info">
          This product is a draft. The embed only works once it is published.
        </Alert>
      )}
      <p className="text-xs leading-5 text-muted">
        Paste this where the payment box should appear.
        {environment === "sandbox" && " This is a test product."}
      </p>
      <pre suppressHydrationWarning className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl border border-border bg-[#fafafd] p-3 text-xs">
        {code}
      </pre>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy code"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!published}
          onClick={() => setPreview((open) => !open)}
        >
          {preview ? "Hide preview" : "Preview"}
        </Button>
      </div>
      {preview && published && <div ref={previewBox} />}
    </div>
  );
}
