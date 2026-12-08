"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Spinner } from "@/components/ui";
import type { PaymentProviderResponse } from "./page.types";
import { PaymentMethodList } from "./PaymentMethodList";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import {
  fetchPaymentProvider,
  savePaymentMethods,
} from "./payment-provider.utils";

export default function PaymentsPage() {
  const router = useRouter();
  const [enabled, setEnabled] = useState<string[]>([]);
  const [methods, setMethods] = useState<
    NonNullable<PaymentProviderResponse["methods"]>
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchPaymentProvider()
      .then((data) => {
        if (!active) return;
        setEnabled(data.enabled);
        setMethods(data.methods || []);
      })
      .catch((loadError) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load payment methods"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function changeMethods(next: string[]) {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const data = await savePaymentMethods(next);
      setEnabled(data.enabled);
      setSuccess("Checkout payment methods saved.");
      router.refresh();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save payment methods"
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted">
        <Spinner className="mr-2 h-5 w-5" /> Loading…
      </div>
    );
  }

  return (
    <>
      <h1 className="sr-only">Payments</h1>
      <SectionHeader
        eyebrow="Payment setup"
        title="Payment methods"
        description="Choose which methods customers see at checkout."
      />
      <PaymentMethodList
        methods={methods}
        enabled={enabled}
        saving={saving}
        onChange={(next) => void changeMethods(next)}
      />
      <p className="mt-2 text-sm text-muted">
        Set up a method to be able to tick it. Products can pick their own.
      </p>
      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {success && (
        <div className="mt-4">
          <Alert variant="success">{success}</Alert>
        </div>
      )}
    </>
  );
}
