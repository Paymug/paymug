"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  ComputerDesk01Icon,
  Copy01Icon,
  Maximize01Icon,
  SmartPhone01Icon,
  Tablet01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { buildEmbedSnippet } from "@/lib/product-embed.utils";
import { FormSwitch } from "@/components/FormSwitch";
import { Alert, Button, Input, Select } from "@/components/ui";
import { labelClass } from "@/components/ui.styles";
import type {
  EmbedCustomField,
  EmbedSettingsProps,
} from "./EmbedSettings.types";

const storageKey = "paymug-embed-settings";
const deviceWidths = { desktop: undefined, tablet: 768, mobile: 375 } as const;
const devices = [
  { id: "desktop", label: "Desktop", icon: ComputerDesk01Icon },
  { id: "tablet", label: "Tablet", icon: Tablet01Icon },
  { id: "mobile", label: "Mobile", icon: SmartPhone01Icon },
] as const;

/** Pick a product and options, copy the code, and see the box below. */
export function EmbedSettings({
  products,
  environment,
  origin,
}: EmbedSettingsProps) {
  const published = products.filter((item) => item.status === "published");
  const [productId, setProductId] = useState(published[0]?.id ?? "");
  const [email, setEmail] = useState("");
  const [discount, setDiscount] = useState("");
  const [variant, setVariant] = useState("");
  const [ref, setRef] = useState("");
  const [fields, setFields] = useState<EmbedCustomField[]>([]);
  const [copied, setCopied] = useState(false);
  const [maxWidth, setMaxWidth] = useState("");
  const [popup, setPopup] = useState(false);
  const [content, setContent] = useState<"none" | "left" | "right">("none");
  const [fullscreen, setFullscreen] = useState(false);
  const [device, setDevice] = useState<keyof typeof deviceWidths>("desktop");
  const previewBox = useRef<HTMLDivElement>(null);
  // Unknown only when the store has no address set: this page's will do.
  const [pageOrigin] = useState(() =>
    typeof window === "undefined" ? "" : window.location.origin,
  );

  const custom = useMemo(
    () => Object.fromEntries(fields.map((field) => [field.key, field.value])),
    [fields],
  );
  const options = {
    product: productId,
    environment,
    email,
    discount,
    variant,
    ref,
    popup,
    content: content === "none" ? undefined : content,
    custom,
  };
  const code = buildEmbedSnippet({ ...options, origin: origin ?? pageOrigin });
  // The preview loads from this page's own address, so it works before the
  // store's domain does. It starts over whenever the code changes.
  const previewCode = buildEmbedSnippet({ ...options, origin: "" });

  // Remember the choices in this browser, so the page opens as it was left.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      if (published.some((item) => item.id === saved.productId)) {
        setProductId(saved.productId);
      }
      if (typeof saved.email === "string") setEmail(saved.email);
      if (typeof saved.discount === "string") setDiscount(saved.discount);
      if (typeof saved.variant === "string") setVariant(saved.variant);
      if (typeof saved.ref === "string") setRef(saved.ref);
      if (typeof saved.maxWidth === "string") setMaxWidth(saved.maxWidth);
      if (typeof saved.popup === "boolean") setPopup(saved.popup);
      if (["none", "left", "right"].includes(saved.content)) {
        setContent(saved.content);
      }
      if (Array.isArray(saved.fields)) {
        setFields(
          saved.fields.filter(
            (field: EmbedCustomField) =>
              typeof field?.key === "string" &&
              typeof field?.value === "string",
          ),
        );
      }
    } catch {
      // Nothing saved, or it cannot be read: start fresh.
    }
    setRestored(true);
    // Only once, when the page opens.
  }, []);
  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          productId,
          email,
          discount,
          variant,
          ref,
          maxWidth,
          popup,
          content,
          fields,
        }),
      );
    } catch {
      // Storage is full or blocked: the choices just are not kept.
    }
  }, [restored, productId, email, discount, variant, ref, maxWidth, popup, content, fields]);

  useEffect(() => {
    const box = previewBox.current;
    if (!box || !productId) return;
    box.replaceChildren();
    const holder = document.createElement("div");
    holder.innerHTML = previewCode.split("\n")[0];
    // A look from the dashboard is not a visit.
    holder.firstElementChild?.setAttribute("data-paymug-preview", "true");
    box.appendChild(holder);
    // Always run the current embed.js, not one left over from earlier.
    delete window.Paymug;
    const script = document.createElement("script");
    script.src = `/embed.js?v=${Date.now()}`;
    box.appendChild(script);
    return () => box.replaceChildren();
  }, [previewCode, productId]);

  useEffect(() => {
    if (!fullscreen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [fullscreen]);

  function updateField(id: number, change: Partial<EmbedCustomField>) {
    setFields((list) =>
      list.map((field) => (field.id === id ? { ...field, ...change } : field)),
    );
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The code can still be selected and copied by hand.
    }
  }

  if (!published.length) {
    return (
      <Alert variant="info">
        Publish a product first. The embed shows published products only.
      </Alert>
    );
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-8">
        <div
          className={
            fullscreen
              ? "fixed inset-0 z-50 flex flex-col bg-[#f6f6f4]"
              : "group relative"
          }
        >
          {fullscreen ? (
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-white px-4 py-2">
              <div className="flex gap-1">
                {devices.map(({ id, label, icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDevice(id)}
                    aria-pressed={device === id}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                      device === id
                        ? "bg-foreground text-white"
                        : "text-foreground hover:bg-[#f6f6f4]"
                    }`}
                  >
                    <HugeiconsIcon icon={icon} size={16} aria-hidden />
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-foreground hover:bg-[#f6f6f4]"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={16} aria-hidden />
                Close
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              aria-label="Full screen"
              className="absolute right-3 top-3 z-10 inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-white text-foreground opacity-0 shadow-sm transition hover:bg-[#f6f6f4] focus:opacity-100 group-hover:opacity-100"
            >
              <HugeiconsIcon icon={Maximize01Icon} size={16} aria-hidden />
            </button>
          )}
          <div
            className={
              fullscreen
                ? "flex-1 overflow-y-auto p-6"
                : "max-h-[calc(100vh-8rem)] overflow-y-auto rounded-t-xl bg-[#f6f6f4] p-6"
            }
          >
            <div
              ref={previewBox}
              className="mx-auto w-full"
              style={{
                maxWidth: fullscreen
                  ? deviceWidths[device]
                  : Number(maxWidth) > 0
                    ? `${maxWidth}px`
                    : undefined,
              }}
            />
          </div>
        </div>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)] lg:self-start lg:overflow-y-auto">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">Embed code</p>
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-foreground hover:text-muted"
            >
              <HugeiconsIcon
                icon={copied ? Tick02Icon : Copy01Icon}
                size={14}
                aria-hidden
              />
              {copied ? "Copied" : "Copy code"}
            </button>
          </div>
          <pre
            suppressHydrationWarning
            className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl border border-border bg-[#fafafd] p-3 text-xs"
          >
            {code}
          </pre>
        </div>
        <Select
          label="Product"
          value={productId}
          onValueChange={setProductId}
          searchable
          options={published.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
        />
        <FormSwitch
          label="Pop-up payment"
          description="Card providers open their form in a pop-up."
          checked={popup}
          onToggle={setPopup}
        />
        <Select
          label="Product content"
          value={content}
          onValueChange={(value) => setContent(value as typeof content)}
          options={[
            { value: "none", label: "None" },
            { value: "left", label: "Left of payment box" },
            { value: "right", label: "Right of payment box" },
          ]}
        />
        <Input
          label="Preview max width (px)"
          type="number"
          min={200}
          value={maxWidth}
          onChange={(event) => setMaxWidth(event.target.value)}
          placeholder="Full width"
        />
        <details className="group border-t border-border pt-4">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground">
            Prefilled details
            <span className="text-muted transition group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="mt-4 space-y-4">
            <div className="grid gap-4">
              <Input
                label="Email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Input
                label="Discount code"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
              />
              <Input
                label="Variant"
                value={variant}
                onChange={(event) => setVariant(event.target.value)}
              />
              <Input
                label="Affiliate code"
                value={ref}
                onChange={(event) => setRef(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <p className={labelClass}>Custom data</p>
              {fields.map((field) => (
                <div key={field.id} className="flex gap-2">
                  <Input
                    className="flex-1"
                    aria-label="Name"
                    placeholder="Name"
                    value={field.key}
                    onChange={(event) =>
                      updateField(field.id, { key: event.target.value })
                    }
                  />
                  <Input
                    className="flex-1"
                    aria-label="Value"
                    placeholder="Value"
                    value={field.value}
                    onChange={(event) =>
                      updateField(field.id, { value: event.target.value })
                    }
                  />
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() =>
                      setFields((list) =>
                        list.filter((item) => item.id !== field.id),
                      )
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="dark"
                onClick={() =>
                  setFields((list) => [
                    ...list,
                    { id: Date.now() + list.length, key: "", value: "" },
                  ])
                }
              >
                Add
              </Button>
            </div>
          </div>
        </details>
      </aside>
    </div>
  );
}
