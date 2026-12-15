"use client";

import { useEffect, useRef, useState } from "react";
import { loadCardFormScript } from "./card-form-script.utils";
import { CardFormModal } from "./CardFormModal";
import { Button } from "./ui";
import type {
  CardFormCheckout,
  CardFormProps,
  VezmoEmbed,
} from "./card-form.types";

/** Card fields drawn by Vezmo, so card numbers never reach this site. */
export function VezmoCardForm({
  form,
  pageUrl,
  inline,
  onClose,
}: CardFormProps<Extract<CardFormCheckout, { kind: "vezmo" }>>) {
  const container = useRef<HTMLDivElement>(null);
  const embed = useRef<VezmoEmbed>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "paying">(
    "loading",
  );
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    const done = () => window.location.assign(form.successUrl);
    void loadCardFormScript("https://api.vezmo.com/api/v1/vezmo.js")
      .then(() => {
        if (!active || !container.current || !window.Vezmo) return;
        embed.current = window
          .Vezmo()
          // The form resizes itself once loaded; until then keep it short.
          .mount(container.current, { clientToken: form.token, height: 360 })
          .on("ready", () => setStatus("ready"))
          .on("processing", () => {
            setError(undefined);
            setStatus("paying");
          })
          .on("success", done)
          .on("pending", done)
          .on("already-paid", done)
          // The buyer finishes in Vezmo's window, or picks another way.
          .on("action-required", () => setStatus("ready"))
          .on("error", ({ message }) => {
            setError(message || "The payment did not go through");
            setStatus("ready");
          })
          .on("expired", () => {
            setError("This form has expired. Close it and try again.");
            setStatus("loading");
          });
      })
      .catch((loadError: Error) => {
        if (active) setError(loadError.message);
      });
    return () => {
      active = false;
      embed.current?.unmount();
      embed.current = null;
    };
  }, [form.token, form.successUrl]);

  return (
    <CardFormModal
      providerName="Vezmo"
      pageUrl={pageUrl}
      inline={inline}
      error={error}
      busy={status === "paying"}
      onClose={onClose}
    >
      <div ref={container} />
      <Button
        type="button"
        className="w-full"
        disabled={status !== "ready"}
        onClick={() => {
          setStatus("paying");
          embed.current?.pay();
        }}
      >
        {status === "loading"
          ? "Loading…"
          : status === "paying"
            ? "Paying…"
            : "Pay now"}
      </Button>
    </CardFormModal>
  );
}
