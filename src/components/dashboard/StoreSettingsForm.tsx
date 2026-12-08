"use client";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  Delete02Icon,
  Image01Icon,
  PencilEdit01Icon,
} from "@hugeicons/core-free-icons";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppIcon } from "@/components/dashboard/Icon";
import { uploadProductCoverImage } from "@/components/product-form.utils";
import { Alert, Button, Input, Select, Textarea } from "@/components/ui";
import { readStoreLogoFile } from "./store-cover.utils";
import type {
  StoreSettingsFormProps,
  StoreSettingsResponse,
  StoreTransactionFeeSelection,
} from "./StoreSettingsForm.types";
import { modePath } from "@/lib/store-mode.utils";

export function StoreSettingsForm({
  storeId,
  initialName,
  initialSlug,
  environment,
  initialDomain,
  initialIsPrimary,
  initialDescription,
  initialLogoImageUrl,
  initialCoverImageUrl,
  initialEmailFrom,
  initialEmailReplyTo,
  initialCurrency,
  initialTransactionFeeType,
  initialTransactionFeeValue,
  previewContent,
}: StoreSettingsFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [slug, setSlug] = useState(initialSlug);
  const [domain, setDomain] = useState(initialDomain || "");
  const [isPrimary, setIsPrimary] = useState(initialIsPrimary);
  const [description, setDescription] = useState(initialDescription);
  const [logoImageUrl, setLogoImageUrl] = useState(initialLogoImageUrl || "");
  const [coverImageUrl, setCoverImageUrl] = useState(
    initialCoverImageUrl || ""
  );
  const [emailFrom, setEmailFrom] = useState(initialEmailFrom || "");
  const [emailReplyTo, setEmailReplyTo] = useState(
    initialEmailReplyTo || ""
  );
  const [currency, setCurrency] = useState(initialCurrency);
  const [transactionFeeType, setTransactionFeeType] =
    useState<StoreTransactionFeeSelection>(
      initialTransactionFeeValue > 0 ? initialTransactionFeeType : "none",
    );
  const [transactionFeeValue, setTransactionFeeValue] = useState(
    (initialTransactionFeeValue / 100).toFixed(2),
  );
  const [saving, setSaving] = useState(false);
  const [primarySaving, setPrimarySaving] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function selectCover(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setCoverUploading(true);
    try {
      setCoverImageUrl(await uploadProductCoverImage(file));
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not upload cover image"
      );
    } finally {
      setCoverUploading(false);
      event.target.value = "";
    }
  }

  async function selectLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      setLogoImageUrl(await readStoreLogoFile(file));
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not read store logo"
      );
    }
  }

  async function makePrimary() {
    if (isPrimary) return;
    setPrimarySaving(true);
    setError(null);
    setSuccess(false);
    const response = await fetch(`/api/stores/${storeId}/primary`, {
      method: "POST",
    });
    const data = (await response.json()) as StoreSettingsResponse;
    setPrimarySaving(false);
    if (!response.ok) {
      setError(data.error || "Could not set primary store");
      return;
    }
    setIsPrimary(true);
    router.refresh();
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);
    const normalizedTransactionFeeValue =
      transactionFeeType === "none"
        ? 0
        : Math.round(Number.parseFloat(transactionFeeValue || "0") * 100);
    if (
      !Number.isFinite(normalizedTransactionFeeValue) ||
      normalizedTransactionFeeValue < 0 ||
      (transactionFeeType === "percentage" &&
        normalizedTransactionFeeValue > 10000)
    ) {
      setSaving(false);
      setError(
        transactionFeeType === "percentage"
          ? "Enter a transaction fee percentage between 0 and 100"
          : "Enter a valid transaction fee amount",
      );
      return;
    }
    const response = await fetch(`/api/stores/${storeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        slug,
        domain,
        description,
        logoImageUrl,
        coverImageUrl,
        emailFrom,
        emailReplyTo,
        currency,
        transactionFeeType:
          transactionFeeType === "none" ? "fixed" : transactionFeeType,
        transactionFeeValue: normalizedTransactionFeeValue,
      }),
    });
    const data = (await response.json()) as StoreSettingsResponse;
    setSaving(false);
    if (!response.ok) {
      setError(data.error || "Could not save store");
      return;
    }
    if (data.store) setSlug(data.store.slug);
    setSuccess(true);
    router.refresh();
  }

  return (
    <form
      onSubmit={save}
      className={`mt-6 flex flex-col rounded-2xl border border-[#e8e8ee] lg:flex-row ${
        editing ? "lg:divide-x lg:divide-[#e8e8ee]" : ""
      }`}
    >
      <section className="relative min-h-full min-w-0 flex-1 lg:sticky lg:top-0 lg:self-start">
        <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
          <Link
            href={modePath(environment, isPrimary ? "/" : `/s/${slug}`)}
            target="_blank"
            className="rounded-lg bg-white/90 px-3 py-2 text-sm font-medium text-accent-dark shadow-sm backdrop-blur hover:underline"
          >
            Open storefront
          </Link>
          <button
            type="button"
            onClick={() => setEditing((current) => !current)}
            aria-label={editing ? "Close store editor" : "Edit store details"}
            aria-expanded={editing}
            title={editing ? "Close store editor" : "Edit store details"}
            className={`grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg shadow-sm backdrop-blur transition ${
              editing
                ? "bg-accent text-dark"
                : "bg-white/90 text-foreground hover:bg-white"
            }`}
          >
            {editing ? <HugeiconsIcon icon={Cancel01Icon} size={17} /> : <HugeiconsIcon icon={PencilEdit01Icon} size={17} />}
          </button>
        </div>
        <div className="relative">
          <label
            htmlFor="store-cover"
            className="group block cursor-pointer"
          >
            {coverImageUrl ? (
              <img
                src={coverImageUrl}
                alt="Store cover preview"
                className="aspect-3/1 w-full rounded-tl-2xl object-cover"
              />
            ) : (
              <div className="grid aspect-3/1 w-full rounded-tl-2xl place-items-center bg-accent-soft text-accent-hover">
                <HugeiconsIcon icon={Image01Icon} size={30} />
              </div>
            )}
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-lg bg-white/90 px-3 py-2 text-sm font-medium text-foreground shadow-sm backdrop-blur transition group-hover:bg-white">
              <HugeiconsIcon icon={Image01Icon} size={17} />
              {coverUploading
                ? "Uploading…"
                : coverImageUrl
                  ? "Replace cover"
                  : "Upload cover"}
            </span>
          </label>
          <input
            id="store-cover"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={selectCover}
            disabled={coverUploading}
            className="sr-only"
          />
          {coverImageUrl && (
            <button
              type="button"
              onClick={() => setCoverImageUrl("")}
              className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-lg bg-white/90 text-red-600 shadow-sm backdrop-blur hover:bg-white"
              aria-label="Remove store cover"
            >
              <HugeiconsIcon icon={Delete02Icon} size={17} />
            </button>
          )}
        </div>
        <div
          className={`relative flex flex-col items-center px-5 text-center ${
            coverImageUrl ? "-mt-7" : "mt-5"
          }`}
        >
          <div className="relative shrink-0">
            <label
              htmlFor="store-logo"
              className={`group grid h-14 w-14 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-[#f7f7f8] text-muted ${
                coverImageUrl ? "ring-4 ring-white" : ""
              }`}
              aria-label={logoImageUrl ? "Replace store logo" : "Upload store logo"}
            >
              {logoImageUrl ? (
                <img
                  src={logoImageUrl}
                  alt="Store logo preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <AppIcon size={32} />
              )}
              <span className="absolute inset-0 grid place-items-center bg-black/35 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100">
                {logoImageUrl ? "Replace" : "Upload"}
              </span>
            </label>
            <input
              id="store-logo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={selectLogo}
              className="sr-only"
            />
            {logoImageUrl && (
              <button
                type="button"
                onClick={() => setLogoImageUrl("")}
                className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-white text-red-600 shadow-sm"
                aria-label="Remove store logo"
              >
                <HugeiconsIcon icon={Delete02Icon} size={12} />
              </button>
            )}
          </div>
          <p className="mt-4 text-xl font-semibold">{name || "Store name"}</p>
          <p className="mt-2 max-w-xl whitespace-pre-line text-sm text-muted">
            {description || "Add a description for your store."}
          </p>
        </div>
        {previewContent && <div className="p-5">{previewContent}</div>}
      </section>

      <div
        className={`shrink-0 overflow-hidden transition-all duration-300 ease-out ${
          editing ? "max-w-[40rem] lg:max-w-[20.5rem]" : "max-w-0"
        }`}
      >
        <div className="w-full space-y-4 rounded-xl p-5 lg:w-[20.5rem]">
        <Input
          label="Store name"
          name="storeName"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
        <Input
          label="Store URL slug"
          name="storeSlug"
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          placeholder="my-store"
          required
        />
        <p className="text-sm text-muted">
          {isPrimary
            ? "Primary storefront: /. Published pages use /page-slug."
            : `Storefront: ${modePath(environment, `/s/${slug || "my-store"}`)}`}
        </p>
        <Input
          label="Store domain (optional)"
          name="storeDomain"
          type="text"
          inputMode="url"
          value={domain}
          onChange={(event) => setDomain(event.target.value)}
          placeholder="https://store.example.com"
        />
        <p className="text-sm text-muted">
          When set on the primary store, every non-API URL permanently redirects
          to this origin while keeping its path and query string.
        </p>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-3.5">
          <div>
            <p className="text-sm font-medium text-foreground">Primary store</p>
            <p className="mt-1 text-xs leading-5 text-muted">
              {isPrimary
                ? "This store uses the root domain and clean page URLs."
                : "Use this store at the root domain."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isPrimary}
            aria-label={
              isPrimary ? "This is the primary store" : "Set as primary store"
            }
            disabled={primarySaving || isPrimary}
            onClick={() => void makePrimary()}
            className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-default disabled:opacity-70 ${
              isPrimary ? "bg-accent" : "bg-[#d9d9e2]"
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition ${
                isPrimary ? "left-5.5" : "left-0.5"
              }`}
            />
          </button>
        </div>
        <Input
          label="Store contact email (optional)"
          name="emailFrom"
          type="email"
          value={emailFrom}
          onChange={(event) => setEmailFrom(event.target.value)}
          placeholder="support@your-store.com"
        />
        <Textarea
          label="Store description"
          name="storeDescription"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={1000}
          placeholder="Tell customers about your store"
        />
        <Input
          label="Customer reply-to override (optional)"
          name="emailReplyTo"
          type="email"
          value={emailReplyTo}
          onChange={(event) => setEmailReplyTo(event.target.value)}
          placeholder={emailFrom || "Same as store email"}
        />
        <p className="text-sm text-muted">
          Emails are sent from the verified Paymug address. Customer replies
          go here, while store alerts go to your Paymug account email.
        </p>
        <Select
          label="Currency"
          name="currency"
          value={currency}
          onValueChange={setCurrency}
          options={[
            { value: "USD", label: "USD" },
            { value: "EUR", label: "EUR" },
            { value: "GBP", label: "GBP" },
            { value: "CAD", label: "CAD" },
            { value: "AUD", label: "AUD" },
          ]}
        />
        <Select
          label="Transaction fee"
          name="transactionFeeType"
          value={transactionFeeType}
          onValueChange={(value) =>
            setTransactionFeeType(value as StoreTransactionFeeSelection)
          }
          options={[
            { value: "none", label: "None" },
            { value: "fixed", label: "Fixed amount" },
            { value: "percentage", label: "Percentage" },
          ]}
        />
        {transactionFeeType !== "none" && (
          <Input
            label={
              transactionFeeType === "percentage"
                ? "Transaction fee (%)"
                : `Transaction fee (${currency})`
            }
            name="transactionFeeValue"
            type="number"
            min="0"
            max={transactionFeeType === "percentage" ? "100" : undefined}
            step="0.01"
            value={transactionFeeValue}
            onChange={(event) => setTransactionFeeValue(event.target.value)}
          />
        )}
        <p className="text-sm text-muted">
          The currency is the default for new products. The transaction fee applies to every product in this store.
        </p>
        {error && <Alert>{error}</Alert>}
        {success && <Alert variant="success">Store saved.</Alert>}
        <div className="sticky bottom-0 bg-white py-3">
          <Button
            type="submit"
            disabled={saving || coverUploading}
            className="w-full py-3"
          >
            {saving ? "Saving…" : "Update"}
          </Button>
        </div>
        </div>
      </div>
    </form>
  );
}
