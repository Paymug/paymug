"use client";

import { useEffect, useRef } from "react";
import { sendToHost } from "@/components/embed-bridge.utils";

/** Tells the seller's page. Carries nothing about the buyer or the order. */
export function EmbedPaid() {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    sendToHost({ type: "paid" });
  }, []);
  return null;
}
