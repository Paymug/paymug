"use client";
import { isRemembered, useRemembered } from "@/lib/page-memory";
import { TableSkeleton } from "./data-table/TableSkeleton";
import { apiKeyColumns } from "./DashboardSkeleton";
import { DataTableFrame } from "@/components/dashboard/data-table/DataTableParts";
import { useDataTable } from "@/components/dashboard/data-table/use-data-table";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  BlockedIcon,
  Copy01Icon,
  Key01Icon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";

import { formatDateTimeInTimeZone } from "@/lib/timezone";
import { useTimeZone } from "./TimeZoneProvider";
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import {
  badgeBaseClass,
  badgeVariantClasses,
} from "@/components/ui.styles";
import {
  apiKeyResourceActions,
  apiKeyResources,
  normalizeApiKeyScopes,
  type ApiKeyAction,
  type ApiKeyResource,
} from "@/lib/api-key-scopes";
import type { ApiKeyRecord } from "@/lib/feature-records.types";
import type { ApiKeysResponse } from "./ApiKeysWorkspace.types";
import {
  dashboardCardClass,
  dashboardIconButtonClass,
} from "./dashboard.styles";

const noColumns: never[] = [];

export function ApiKeysWorkspace() {
  const keysTable = useDataTable("api-keys", noColumns);
  const timeZone = useTimeZone();
  const [keys, setKeys] = useRemembered<ApiKeyRecord[]>("api-keys", []);
  const [name, setName] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [secret, setSecret] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(() => !isRemembered("api-keys"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(!isRemembered("api-keys"));
    try {
      const response = await fetch("/api/api-keys");
      const data = (await response.json()) as ApiKeysResponse;
      if (!response.ok) throw new Error(data.error || "Could not load API keys");
      setKeys(data.keys || []);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Could not load API keys"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          scopes,
          expiresAt: expiresAt
            ? new Date(`${expiresAt}T23:59:59.999Z`).toISOString()
            : undefined,
        }),
      });
      const data = (await response.json()) as ApiKeysResponse;
      if (!response.ok || !data.secret) {
        throw new Error(data.error || "Could not create API key");
      }
      setSecret(data.secret);
      setName("");
      setScopes([]);
      setExpiresAt("");
      setFormOpen(false);
      await load();
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Could not create API key"
      );
    } finally {
      setSaving(false);
    }
  }

  function toggleScope(resource: ApiKeyResource, action: ApiKeyAction) {
    const scope = `${resource}:${action}`;
    setScopes((current) =>
      normalizeApiKeyScopes(
        current.includes(scope)
          ? current.filter((value) =>
              // Unchecking read also clears write/delete for that resource.
              action === "read"
                ? !value.startsWith(`${resource}:`)
                : value !== scope
            )
          : [...current, scope]
      )
    );
  }

  async function revokeKey(key: ApiKeyRecord) {
    if (!confirm(`Revoke “${key.name}”? This cannot be undone.`)) return;
    const response = await fetch(`/api/api-keys/${key.id}`, {
      method: "DELETE",
    });
    const data = (await response.json()) as ApiKeysResponse;
    if (!response.ok) {
      setError(data.error || "Could not revoke API key");
      return;
    }
    await load();
  }

  return (
    <div className="mt-6">
      <div className={`${dashboardCardClass} mb-4 p-4 text-sm leading-5 text-muted`}>
        Authenticate with <code>Authorization: Bearer YOUR_KEY</code>. Available
        read endpoints: <code>/api/v1/products</code>,{" "}
        <code>/api/v1/orders</code>, and <code>/api/v1/customers</code>. AI
        clients can use the same key with the MCP server at{" "}
        <code>/api/mcp</code>. Each key only works for the permissions you
        select.
      </div>
      <div className="flex justify-end">
        {!formOpen && (
          <Button type="button" onClick={() => setFormOpen(true)}>
            <HugeiconsIcon icon={PlusSignIcon} size={15} aria-hidden strokeWidth={2} />
            Create API key
          </Button>
        )}
      </div>

      {secret && (
        <Alert variant="success">
          <p className="font-semibold">Copy this key now</p>
          <p className="mt-1 text-sm">
            It is shown only once and cannot be recovered later.
          </p>
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-white/70 p-2">
            <code className="min-w-0 flex-1 break-all text-sm">{secret}</code>
            <button
              type="button"
              className={`${dashboardIconButtonClass} !h-8 !w-8`}
              onClick={() => void navigator.clipboard.writeText(secret)}
              aria-label="Copy API key"
            >
              <HugeiconsIcon icon={Copy01Icon} size={15} aria-hidden />
            </button>
          </div>
        </Alert>
      )}

      {formOpen && (
        <form
          onSubmit={createKey}
          className={`${dashboardCardClass} mt-3 grid gap-4 p-5 sm:grid-cols-2`}
        >
          <Input
            label="Key name"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Production integration"
            required
          />
          <Input
            label="Expiration (optional)"
            name="expiresAt"
            type="date"
            value={expiresAt}
            onChange={(event) => setExpiresAt(event.target.value)}
          />
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm font-medium">Permissions</legend>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th className="px-3 py-2 font-medium">Resource</th>
                    {(["read", "write", "delete"] as const).map((action) => (
                      <th key={action} className="px-3 py-2 font-medium capitalize">
                        {action}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {apiKeyResources.map((resource) => (
                    <tr key={resource} className="border-b border-border last:border-0">
                      <td className="px-3 py-2 font-medium capitalize">{resource}</td>
                      {(["read", "write", "delete"] as const).map((action) => (
                        <td key={action} className="px-3 py-2">
                          {apiKeyResourceActions[resource].includes(action) ? (
                            <input
                              type="checkbox"
                              checked={scopes.includes(`${resource}:${action}`)}
                              onChange={() => toggleScope(resource, action)}
                              aria-label={`${action} ${resource}`}
                            />
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted">
              Write and delete include read. Grant only what the integration needs.
            </p>
          </fieldset>
          {error && (
            <div className="sm:col-span-2">
              <Alert>{error}</Alert>
            </div>
          )}
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={saving || scopes.length === 0}>
              {saving ? "Creating…" : "Create key"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {!formOpen && error && <div className="mt-3"><Alert>{error}</Alert></div>}

      <div
        className={`mt-3 ${!loading && keys.length === 0 ? dashboardCardClass : ""}`}
      >
        {loading ? (
          <TableSkeleton stickyActions tableId="api-keys" columns={apiKeyColumns} minWidth={800} rows={3} />
        ) : keys.length === 0 ? (
          <div className="flex min-h-56 items-center justify-center p-8 text-center">
            <div className="max-w-sm">
              <HugeiconsIcon icon={Key01Icon} className="mx-auto text-muted" size={30} aria-hidden />
              <h2 className="mt-3 text-sm font-semibold">No API keys yet</h2>
              <p className="mt-2 text-sm leading-5 text-muted">
                Create a key to authenticate requests to the Paymug API.
              </p>
            </div>
          </div>
        ) : (
          <DataTableFrame stickyActions table={keysTable} total={keys.length}>
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Key</th>
                  <th className="px-4 py-3 font-medium">Permissions</th>
                  <th className="px-4 py-3 font-medium">Last used</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="w-20 px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {keysTable.pageRows(keys).map((key) => (
                  <tr key={key.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium">{key.name}</td>
                    <td className="px-4 py-3 font-mono">{key.keyPrefix}</td>
                    <td className="max-w-64 px-4 py-3 text-xs text-muted">
                      {key.scopes.join(", ")}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {key.lastUsedAt ? formatDateTimeInTimeZone(key.lastUsedAt, timeZone) : "Never"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`${badgeBaseClass} ${
                          badgeVariantClasses[key.revokedAt ? "danger" : "success"]
                        }`}
                      >
                        {key.revokedAt ? "Revoked" : "Active"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!key.revokedAt && (
                        <button
                          type="button"
                          className={`${dashboardIconButtonClass} !h-8 !w-8`}
                          onClick={() => void revokeKey(key)}
                          aria-label={`Revoke ${key.name}`}
                        >
                          <HugeiconsIcon icon={BlockedIcon} size={15} aria-hidden />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableFrame>
        )}
      </div>
    </div>
  );
}
