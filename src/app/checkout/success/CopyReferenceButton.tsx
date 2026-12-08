"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

export function CopyReferenceButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The code can still be selected and copied by hand.
    }
  }

  return (
    <Button type="button" variant="outline" className="mt-2 w-full" onClick={copy}>
      {copied ? "Copied" : "Copy reference"}
    </Button>
  );
}
