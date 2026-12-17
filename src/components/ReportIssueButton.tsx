"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlertCircleIcon,
  Cancel01Icon,
  Image01Icon,
} from "@hugeicons/core-free-icons";
import { Alert, Button, Input } from "./ui";
import { inputClass, labelClass } from "./ui.styles";
import { useEmbedOverlay } from "./embed-bridge.utils";

const maxImages = 3;

/** "Report an issue": tells the seller that paying did not work. */
export function ReportIssueButton({
  productId,
  email: initialEmail = "",
}: {
  productId: string;
  email?: string;
}) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  // Starts as the email typed at checkout, if any; the buyer may change it.
  const [email, setEmail] = useState<string>();
  const [images, setImages] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useEmbedOverlay(open);

  function close() {
    setOpen(false);
    if (sent) {
      setSent(false);
      setDescription("");
      setImages([]);
    }
  }

  function addImages(files: FileList | File[]) {
    const picked = Array.from(files).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (picked.length === 0) return;
    setImages((current) => [...current, ...picked].slice(0, maxImages));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const body = new FormData();
      body.set("productId", productId);
      body.set("description", description);
      body.set("email", email ?? initialEmail);
      images.forEach((image) => body.append("images", image));
      const response = await fetch("/api/checkout/report", {
        method: "POST",
        body,
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "Could not send");
      setSent(true);
    } catch (reportError) {
      setError(
        reportError instanceof Error ? reportError.message : "Could not send",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="mx-auto flex items-center gap-1.5 py-2 text-xs text-muted hover:underline"
        onClick={() => setOpen(true)}
      >
        <HugeiconsIcon icon={AlertCircleIcon} size={14} aria-hidden />
        Report an issue
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/40 p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Report an issue"
              className="my-auto w-full max-w-md space-y-3 rounded-xl bg-white p-4 text-sm shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Report an issue</h2>
                <button
                  type="button"
                  className="text-muted disabled:opacity-40"
                  disabled={busy}
                  onClick={close}
                >
                  Close
                </button>
              </div>
              {sent ? (
                <>
                  <p>Thanks. The seller has your report.</p>
                  <Button type="button" className="w-full" onClick={close}>
                    Done
                  </Button>
                </>
              ) : (
                <form onSubmit={submit} className="space-y-3">
                  <div>
                    <label htmlFor="report-description" className={labelClass}>
                      What went wrong with your payment?
                      <span aria-hidden> *</span>
                    </label>
                    {/* The box takes dropped screenshots; the text area sits inside it. */}
                    <div
                      className={`${inputClass} !p-0 ${dragging ? "!border-accent !ring-3 !ring-accent/25" : ""}`}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={(event) => {
                        event.preventDefault();
                        setDragging(false);
                        addImages(event.dataTransfer.files);
                      }}
                    >
                      <textarea
                        id="report-description"
                        name="description"
                        required
                        minLength={10}
                        maxLength={2000}
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder="For example: my card was charged but I got no order."
                        className="block min-h-[110px] w-full resize-y rounded-xl bg-transparent px-3.5 py-2.5 outline-none placeholder:text-stone-400"
                      />
                      <div className="flex flex-wrap items-center gap-2 px-3 pb-2.5">
                        <button
                          type="button"
                          className="flex items-center gap-1.5 text-xs font-medium text-muted hover:underline disabled:opacity-40"
                          disabled={images.length >= maxImages}
                          onClick={() => fileInput.current?.click()}
                        >
                          <HugeiconsIcon icon={Image01Icon} size={14} aria-hidden />
                          Attach image
                        </button>
                        <input
                          ref={fileInput}
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(event) => {
                            addImages(event.target.files ?? []);
                            event.target.value = "";
                          }}
                        />
                        {images.map((image, index) => (
                          <span
                            key={`${image.name}-${index}`}
                            className="flex max-w-[9rem] items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-xs"
                          >
                            <span className="truncate">{image.name}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${image.name}`}
                              onClick={() =>
                                setImages((current) =>
                                  current.filter((_, i) => i !== index),
                                )
                              }
                            >
                              <HugeiconsIcon icon={Cancel01Icon} size={12} aria-hidden />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Optional: drop up to {maxImages} screenshots here, 5 MB each.
                    </p>
                  </div>
                  <Input
                    label="Your email (optional, so the seller can reply)"
                    name="email"
                    type="email"
                    value={email ?? initialEmail}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                  />
                  {error && <Alert>{error}</Alert>}
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? "Sending…" : "Send report"}
                  </Button>
                </form>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
