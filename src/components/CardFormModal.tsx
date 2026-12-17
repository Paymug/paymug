"use client";

import { createPortal } from "react-dom";
import { isEmbedPage, useEmbedOverlay } from "./embed-bridge.utils";
import { Alert } from "./ui";
import type { CardFormModalProps } from "./card-form.types";

export function CardFormModal({
  providerName,
  pageUrl,
  error,
  busy,
  inline,
  onClose,
  children,
}: CardFormModalProps) {
  useEmbedOverlay(!inline);
  const form = (
    <>
      {error && <Alert>{error}</Alert>}
      {children}
      {pageUrl && (
        <p className="text-center text-xs text-muted">
          Form not showing?{" "}
          {/* A provider's page does not work inside the embed's box. */}
          <a
            className="underline"
            href={pageUrl}
            target={isEmbedPage() ? "_top" : undefined}
          >
            Pay on {providerName}&apos;s page
          </a>
        </p>
      )}
    </>
  );
  if (inline) return <div className="space-y-3 text-sm">{form}</div>;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Card payment"
        className="my-auto w-full max-w-md space-y-3 rounded-xl bg-white p-4 text-sm shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Pay by card</h2>
          <button
            type="button"
            className="text-muted disabled:opacity-40"
            disabled={busy}
            onClick={onClose}
          >
            Close
          </button>
        </div>
        {form}
      </div>
    </div>,
    document.body,
  );
}
