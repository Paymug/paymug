"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";

/** Small icon that copies one payment detail. */
export function CopyValueButton({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The value can still be selected and copied by hand.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? `${label} copied` : `Copy ${label.toLowerCase()}`}
      title={copied ? "Copied" : "Copy"}
      className="shrink-0 cursor-pointer rounded p-1 text-muted transition hover:bg-[#f4f4f8] hover:text-foreground"
    >
      <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} size={15} aria-hidden />
    </button>
  );
}
