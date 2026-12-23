"use client";

import { ShoppingBag01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState, type FormEvent } from "react";
import { dashboardIconButtonClass } from "@/components/dashboard/dashboard.styles";
import { FormSwitch } from "@/components/FormSwitch";
import { Alert, Button, Input, Select, Textarea } from "@/components/ui";
import {
  checkoutReminderPlaceholders,
  defaultCheckoutReminderBody,
  defaultCheckoutReminderSubject,
  renderCheckoutReminderEmail,
} from "@/lib/checkout-reminder-email";
import { getProductPublicPath } from "@/lib/product-paths";
import { RecentOrdersModal } from "./RecentOrdersModal";
import type { AbandonedCheckoutAutomationProps } from "./AbandonedCheckoutAutomation.types";

export function AbandonedCheckoutAutomation({
  initialEnabled,
  initialSubject,
  initialBody,
  storeName,
  products,
}: AbandonedCheckoutAutomationProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [subject, setSubject] = useState(
    initialSubject || defaultCheckoutReminderSubject,
  );
  const [body, setBody] = useState(initialBody || defaultCheckoutReminderBody);
  const [savingEmail, setSavingEmail] = useState(false);
  const [saved, setSaved] = useState(false);
  const [preview, setPreview] = useState(false);
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [name, setName] = useState("");
  const [showOrders, setShowOrders] = useState(false);

  async function toggle(nextEnabled: boolean) {
    setEnabled(nextEnabled);
    setSaving(true);
    setError("");
    const response = await fetch("/api/settings/automations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: nextEnabled }),
    });
    setSaving(false);
    if (!response.ok) {
      const result = (await response.json()) as { error?: string };
      setEnabled(!nextEnabled);
      setError(result.error || "Could not update automation");
    }
  }

  function insert(token: string) {
    const field = document.getElementById("body") as HTMLTextAreaElement;
    const { selectionStart, selectionEnd } = field;
    setBody(body.slice(0, selectionStart) + token + body.slice(selectionEnd));
    setSaved(false);
    requestAnimationFrame(() => {
      field.focus();
      const cursor = selectionStart + token.length;
      field.setSelectionRange(cursor, cursor);
    });
  }

  async function saveEmail(event: FormEvent) {
    event.preventDefault();
    setSavingEmail(true);
    setSaved(false);
    setError("");
    const response = await fetch("/api/settings/automations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      // Unchanged default text is stored as null so it keeps following the default.
      body: JSON.stringify({
        emailSubject:
          subject === defaultCheckoutReminderSubject ? null : subject,
        emailBody: body === defaultCheckoutReminderBody ? null : body,
      }),
    });
    setSavingEmail(false);
    if (!response.ok) {
      const result = (await response.json()) as { error?: string };
      setError(result.error || "Could not save email");
      return;
    }
    setSaved(true);
  }

  const product = products.find((item) => item.id === productId);
  const email =
    preview &&
    renderCheckoutReminderEmail(
      { subject, body },
      {
        name,
        email: "customer@example.com",
        productName: product?.name ?? "Your product",
        storeName,
        checkoutUrl: product
          ? `${window.location.origin}${getProductPublicPath(product)}`
          : window.location.origin,
      },
    );

  return (
    <>
    <form
      onSubmit={saveEmail}
      className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div className="min-w-0">
        {email ? (
          <div className="rounded-xl bg-[#f6f6f4] p-6">
            <div className="mx-auto max-w-[560px] rounded-2xl border border-[#e8e8ee] bg-white p-8">
              <p className="border-b border-border pb-4 font-semibold">
                {email.subject}
              </p>
              {/* Placeholder values and template text are escaped by the renderer. */}
              <div
                className="pointer-events-none mt-4 break-words text-sm leading-6 [&_a]:underline [&_p]:mb-4"
                dangerouslySetInnerHTML={{ __html: email.html }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <Input
              label="Subject"
              name="subject"
              required
              maxLength={200}
              value={subject}
              onChange={(event) => {
                setSubject(event.target.value);
                setSaved(false);
              }}
            />
            <Textarea
              label="Message"
              name="body"
              required
              rows={14}
              maxLength={5000}
              value={body}
              onChange={(event) => {
                setBody(event.target.value);
                setSaved(false);
              }}
            />
          </div>
        )}
      </div>

      <aside className="order-first rounded-2xl border border-[#e8e8ee] bg-white p-5 lg:sticky lg:top-4 lg:order-none">
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-medium">Abandoned checkout reminder</h2>
          <label className="relative inline-flex shrink-0 cursor-pointer items-center">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={enabled}
              disabled={saving}
              onChange={(event) => void toggle(event.target.checked)}
              aria-label="Enable abandoned checkout reminders"
            />
            <span className="h-6 w-11 rounded-full bg-[#d9d9e1] transition peer-checked:bg-accent peer-disabled:opacity-50 after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-5" />
          </label>
        </div>
        <p className="mt-2 text-sm leading-6 text-muted">
          Email a signed-in customer one hour after they view a product and
          leave without completing payment.
        </p>

        <div className="mt-5 space-y-4 border-t border-border pt-5">
          <FormSwitch label="Preview" checked={preview} onToggle={setPreview} />
          {preview && (
            <>
              <Select
                label="Product"
                value={productId}
                onValueChange={setProductId}
                searchable
                options={products.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
              />
              <Input
                label="Customer name"
                value={name}
                placeholder="there"
                onChange={(event) => setName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
              />
            </>
          )}
        </div>

        {!preview && (
          <div className="mt-5 border-t border-border pt-5">
            <h3 className="text-sm font-medium">Placeholders</h3>
            <p className="mt-1 text-xs leading-5 text-muted">
              Click to insert into the message. The checkout link is added at the
              end if you leave it out.
            </p>
            <ul className="mt-3 space-y-2">
              {checkoutReminderPlaceholders.map(({ token, label }) => (
                <li key={token}>
                  <button
                    type="button"
                    className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 text-left text-xs text-muted hover:text-foreground"
                    onClick={() => insert(token)}
                  >
                    <code className="rounded bg-[#f3f3f5] px-1.5 py-0.5 text-foreground">
                      {token}
                    </code>
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 space-y-3">
          {error && <Alert>{error}</Alert>}
          {saved && <Alert variant="success">Email saved</Alert>}
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={`${dashboardIconButtonClass} group/orders shrink-0`}
              onClick={() => setShowOrders(true)}
              aria-label="Recent orders"
            >
              <HugeiconsIcon icon={ShoppingBag01Icon} size={20} aria-hidden />
              <span
                role="tooltip"
                aria-hidden="true"
                className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity group-hover/orders:opacity-100 group-focus-visible/orders:opacity-100"
              >
                Recent orders
              </span>
            </button>
            <Button type="submit" className="flex-1" disabled={savingEmail}>
              {savingEmail ? "Saving…" : "Save email"}
            </Button>
          </div>
        </div>
      </aside>
    </form>
    {showOrders && <RecentOrdersModal onClose={() => setShowOrders(false)} />}
    </>
  );
}
