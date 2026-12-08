"use client";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  PlusSignIcon,
  Store01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import type { Store } from "@/lib/types";
import type {
  StoresApiResponse,
  StoresWorkspaceProps,
} from "./StoresWorkspace.types";
import { modePath } from "@/lib/store-mode.utils";

export function StoresWorkspace({
  initialStores,
  activeStoreId,
  primaryStoreId,
  environment,
}: StoresWorkspaceProps) {
  const router = useRouter();
  const [stores, setStores] = useState(initialStores);
  const [name, setName] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function create() {
    setWorking(true);
    setError("");
    const response = await fetch("/api/stores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const result = (await response.json()) as StoresApiResponse;
    setWorking(false);
    if (!response.ok || !result.store) {
      setError(result.error || "Could not create store");
      return;
    }
    setStores((current) => [...current, result.store as Store]);
    setName("");
    router.refresh();
  }

  async function activate(storeId: string) {
    setWorking(true);
    setError("");
    const response = await fetch(`/api/stores/${storeId}/activate`, {
      method: "POST",
    });
    const result = (await response.json()) as StoresApiResponse;
    setWorking(false);
    if (!response.ok) {
      setError(result.error || "Could not switch store");
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stores.map((store) => {
          const active = store.id === activeStoreId;
          const primary = store.id === primaryStoreId;
          return (
            <div
              key={store.id}
              className="rounded-2xl border border-[#e8e8ee] bg-white p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f7f7f8]">
                  <HugeiconsIcon icon={Store01Icon} size={20} />
                </span>
                {active && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    <HugeiconsIcon icon={Tick02Icon} size={13} strokeWidth={2} /> Active
                  </span>
                )}
              </div>
              <p className="mt-4 font-semibold">{store.name}</p>
              <p className="mt-1 truncate text-sm text-muted">
                {modePath(environment, primary ? "/" : `/s/${store.slug}`)}
              </p>
              <div className="mt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={working || active}
                  onClick={() => void activate(store.id)}
                >
                  {active ? "Active" : "Manage store"}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <form
        id="add-store"
        className="rounded-2xl border border-[#e8e8ee] bg-white p-5 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <h2 className="font-semibold">Add another store</h2>
        <div className="mt-4 flex items-end gap-3">
          <Input
            className="flex-1"
            label="Store name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
          <Button type="submit" disabled={working}>
            <HugeiconsIcon icon={PlusSignIcon} size={16} /> Add store
          </Button>
        </div>
        {error && <div className="mt-4"><Alert>{error}</Alert></div>}
      </form>
    </div>
  );
}
