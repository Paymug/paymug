"use client";
import { TableSearch } from "@/components/dashboard/TableSearch";
import { useTableSearch } from "@/components/dashboard/data-table/use-table-search";
import { orderSearchFields } from "../table-search.utils";
import { orderColumns } from "@/components/dashboard/data-table/columns";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Download01Icon,
  GithubIcon,
  Key01Icon,
  PackageIcon,
} from "@hugeicons/core-free-icons";

import {
  DataTableColgroup,
  DataTableFrame,
  DataTableHeadCell,
  DataTableSettingsCell,
  DataTableSettingsHeadCell,
} from "@/components/dashboard/data-table/DataTableParts";
import { useDataTable } from "@/components/dashboard/data-table/use-data-table";
import { useUrlPaging } from "@/components/dashboard/data-table/use-url-paging";
import { useState } from "react";
import { ProductDescription } from "@/components/ProductDescription";
import { RightDrawerModal } from "@/components/dashboard/RightDrawerModal";
import {
  dashboardCardClass,
} from "@/components/dashboard/dashboard.styles";
import { badgeBaseClass, badgeVariantClasses } from "@/components/ui.styles";
import { formatGatewayName, formatMoney } from "@/lib/format";
import {
  formatProductFileSize,
  getProductFileDownloadUrl,
} from "@/lib/product-files.utils";
import { CustomerAvatar } from "@/components/CustomerAvatar";
import { getCustomerPath } from "@/lib/customer-link.utils";
import type {
  DashboardOrderItem,
  OrdersWorkspaceProps,
} from "./OrdersWorkspace.types";
import { useTimeZone } from "@/components/dashboard/TimeZoneProvider";
import {
  formatOrderDateTime,
  formatOrderListDate,
  formatOrderNumber,
  getOrderStatusBadgeVariant,
} from "./orders.utils";
import Link from "next/link";
import { OrderActionsMenu } from "./OrderActionsMenu";
import { PendingTransfers } from "./PendingTransfers";

function StatusBadge({ status }: { status: DashboardOrderItem["status"] }) {
  return (
    <span
      className={`${badgeBaseClass} capitalize ${
        badgeVariantClasses[getOrderStatusBadgeVariant(status)]
      }`}
    >
      {status}
    </span>
  );
}

function OrderDetailDrawer({
  order,
  onClose,
}: {
  order: DashboardOrderItem;
  onClose(): void;
}) {
  const timeZone = useTimeZone();
  const orderNumber = formatOrderNumber(order.id);
  const benefitsAvailable = Boolean(
    order.deliveryContent ||
      order.productFiles.length ||
      order.license ||
      order.githubRepository
  );

  return (
    <RightDrawerModal
      eyebrow="Order"
      title={`Order ${orderNumber}`}
      description={formatOrderDateTime(order.createdAt, timeZone)}
      descriptionAction={
        <OrderActionsMenu
          orderId={order.id}
          orderNumber={orderNumber}
          canResend={order.status === "paid"}
        />
      }
      onClose={onClose}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <StatusBadge status={order.status} />
          <a
            href={`/invoices/${encodeURIComponent(order.id)}`}
            className="rounded-lg border border-[#e0e0e8] px-3 py-1.5 text-xs font-semibold text-[#34343e] transition hover:bg-[#f7f7f8]"
          >
            View invoice
          </a>
          <span className="text-xs capitalize text-[#8b8ba3]">
            {order.gateway}
            {order.environment === "sandbox" ? " · Test" : ""}
          </span>
        </div>

        {order.timeline?.some((entry) => entry.transferReference) && (
          <PendingTransfers
            entries={order.timeline.filter((entry) => entry.transferReference)}
          />
        )}

        {order.status === "failed" && order.paymentFailureDetails && (
          <section className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
            <h3 className="text-sm font-semibold text-red-800">
              Payment failure
            </h3>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words font-sans text-xs leading-5 text-red-700">
              {order.paymentFailureDetails}
            </pre>
          </section>
        )}

        <section>
          <div className="mb-3 flex items-center gap-2">
            <HugeiconsIcon icon={PackageIcon} size={16} className="text-[#9a9aaf]" strokeWidth={2} />
            <h3 className="text-sm font-semibold text-[#2a2a33]">
              Product details
            </h3>
          </div>
          <div className="rounded-xl border border-[#ececf1] bg-[#fafafd]">
            <Link href={`/dashboard/product/${order.id}`} className="border-b border-[#ececf1] px-4 py-3 block">
              {/* <img src={order.produ} */}
              <p className="font-medium text-[#2a2a33]">{order.productName}</p>
              {/* {order.productDescription && (
                <p className="mt-1 line-clamp-2 text-sm text-[#8b8ba3]">
                  {order.productDescription.replace(/<[^>]+>/g, " ").trim()}
                </p>
              )} */}
            </Link>
            <dl className="space-y-2.5 px-4 py-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#8b8ba3]">Product price</dt>
                <dd className="tabular-nums font-medium">
                  {formatMoney(order.productPrice, order.currency)}
                </dd>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[#8b8ba3]">
                    Discount
                    {order.discountCode ? ` (${order.discountCode})` : ""}
                  </dt>
                  <dd className="tabular-nums font-medium text-emerald-700">
                    −{formatMoney(order.discountAmount, order.currency)}
                  </dd>
                </div>
              )}
              {order.transactionFeeAmount > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[#8b8ba3]">
                    {order.gateway === "free"
                      ? "Transaction fee"
                      : `${formatGatewayName(order.gateway)} transaction fee`}
                  </dt>
                  <dd className="tabular-nums font-medium">
                    {formatMoney(order.transactionFeeAmount, order.currency)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-4 border-t border-[#ececf1] pt-2.5">
                <dt className="font-semibold text-[#2a2a33]">Paid</dt>
                <dd className="tabular-nums font-semibold text-[#2a2a33]">
                  {formatMoney(order.amount, order.currency)}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-sm font-semibold text-[#2a2a33]">
            Customer
          </h3>
          <Link
            href={getCustomerPath(order.customerEmail)}
            className="flex items-center gap-3 rounded-xl border border-[#ececf1] px-4 py-3 transition hover:bg-[#fafafd]"
          >
            <CustomerAvatar
              name={order.customerName}
              email={order.customerEmail}
              avatarUrl={order.customerAvatarUrl}
              size="lg"
            />
            <div className="min-w-0">
              <p className="truncate font-medium text-[#2a2a33]">
                {order.customerName}
              </p>
              <p className="mt-0.5 truncate text-sm text-[#8b8ba3]">
                {order.customerEmail}
              </p>
            </div>
          </Link>
          <dl className="mt-3 rounded-xl border border-[#ececf1] px-4 py-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-[#8b8ba3]">Source</dt>
              <dd className="min-w-0 truncate text-right font-medium" title={order.source}>{order.source ?? "Unknown"}</dd>
            </div>
            <div className="mt-2 flex justify-between gap-3">
              <dt className="text-[#8b8ba3]">City</dt>
              <dd className="min-w-0 truncate text-right font-medium">{order.city ?? "Unknown"}</dd>
            </div>
            <div className="mt-2 flex justify-between gap-3">
              <dt className="text-[#8b8ba3]">Country</dt>
              <dd className="min-w-0 truncate text-right font-medium">{order.country ?? "Unknown"}</dd>
            </div>
          </dl>
          {order.customerNote && (
            <div className="mt-3 rounded-xl border border-[#ececf1] px-4 py-3">
              <p className="text-sm font-semibold text-[#2a2a33]">
                Customer note
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[#555563]">
                {order.customerNote}
              </p>
            </div>
          )}
        </section>

        <section>
          <h3 className="mb-3 text-sm font-semibold text-[#2a2a33]">
            Product benefits
          </h3>
          <div className="space-y-3">
            {order.deliveryContent && (
              <div className="rounded-xl border border-[#ececf1] p-4">
                <p className="text-sm font-semibold text-[#2a2a33]">
                  Included content
                </p>
                <ProductDescription
                  value={order.deliveryContent}
                  className="mt-2 text-sm text-[#555563]"
                />
              </div>
            )}

            {!!order.productFiles.length && (
              <div className="rounded-xl border border-[#ececf1] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#2a2a33]">
                  <HugeiconsIcon icon={Download01Icon} size={16} className="text-[#9b7600]" />
                  Downloads
                </div>
                <div className="mt-3 space-y-2">
                  {order.productFiles.map((file) => (
                    <a
                      key={file.id}
                      href={getProductFileDownloadUrl(order.id, file.id)}
                      className="flex items-center justify-between gap-3 rounded-lg bg-[#f7f7f8] px-3 py-2.5 text-sm font-medium transition hover:bg-[#fff6d1]"
                    >
                      <span className="min-w-0 truncate">{file.name}</span>
                      <span className="shrink-0 text-xs text-[#8b8ba3]">
                        {formatProductFileSize(file.size)}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {order.license && (
              <div className="rounded-xl border border-[#ececf1] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#2a2a33]">
                    <HugeiconsIcon icon={Key01Icon} size={16} className="text-[#9b7600]" />
                    License key
                  </div>
                  <span className="rounded-full bg-[#f2f2f6] px-2 py-0.5 text-xs font-medium capitalize text-[#6f6f84]">
                    {order.license.status}
                  </span>
                </div>
                <code className="mt-3 block break-all rounded-lg bg-[#f7f7f8] px-3 py-2.5 text-sm">
                  {order.license.key}
                </code>
                {order.license.expiresAt && (
                  <p className="mt-2 text-xs text-[#8b8ba3]">
                    Expires {formatOrderListDate(order.license.expiresAt, timeZone)}
                  </p>
                )}
                {order.license.perpetual && (
                  <div className="mt-2 text-xs leading-5 text-[#8b8ba3]">
                    <p className="font-medium text-[#6f6238]">Lifetime use</p>
                    <p>
                      {order.license.updatesActive
                        ? order.license.updatesExpireAt
                          ? `Updates through ${formatOrderListDate(order.license.updatesExpireAt, timeZone)}`
                          : "Updates included"
                        : "Update period ended"}
                    </p>
                  </div>
                )}
              </div>
            )}

            {order.githubRepository && (
              <div className="rounded-xl border border-[#ececf1] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#2a2a33]">
                  <HugeiconsIcon icon={GithubIcon} size={16} />
                  Repository access
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-[#f7f7f8] px-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate font-medium">
                    {order.githubRepository}
                  </span>
                  {order.githubAccessStatus && (
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-medium capitalize text-[#6f6f84] ring-1 ring-[#ececf1]">
                      {order.githubAccessStatus.replace(/_/g, " ")}
                    </span>
                  )}
                </div>
                {order.githubUsername && (
                  <p className="mt-2 text-xs text-[#8b8ba3]">
                    GitHub @{order.githubUsername}
                  </p>
                )}
              </div>
            )}

            {!benefitsAvailable && (
              <div className="rounded-xl border border-[#ececf1] bg-[#fafafd] px-4 py-3 text-sm text-[#6f6f84]">
                {order.status === "paid"
                  ? "No downloadable benefits are attached to this order."
                  : "Benefits unlock after the order is paid."}
              </div>
            )}
          </div>
        </section>

        {order.timeline && order.timeline.length > 0 && (
          <section>
            <div className="mb-3 flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#2a2a33]">
                Activity timeline
              </h3>
              <span className="text-xs text-[#8b8ba3]">
                {order.timeline.length} {order.timeline.length === 1 ? "order" : "orders"}
              </span>
            </div>
            <ol className="space-y-3 border-l border-[#ececf1] pl-4">
              {[...order.timeline].reverse().map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#d8d8e0]" />
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={entry.status} />
                    <span className="text-xs text-[#8b8ba3]">
                      {formatOrderDateTime(entry.paidAt || entry.createdAt, timeZone)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#8b8ba3]">
                    {formatMoney(entry.amount, entry.currency)} · {entry.gateway}
                    {entry.source ? ` · from ${entry.source}` : ""}
                  </p>
                  {entry.paymentFailureDetails && (
                    <p className="mt-1 line-clamp-2 text-xs text-red-600">
                      {entry.paymentFailureDetails}
                    </p>
                  )}
                  {entry.emails?.map((email) => (
                    <p key={email.id} className="mt-1 text-xs text-[#6f6f84]">
                      <span className={email.status === "failed" ? "text-red-600" : ""}>
                        Email {email.status}
                      </span>
                      {` · ${email.subject} · to ${email.toEmail} · ${formatOrderDateTime(email.createdAt, timeZone)}`}
                      {email.error ? ` · ${email.error}` : ""}
                    </p>
                  ))}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </RightDrawerModal>
  );
}

export function OrdersWorkspace({
  orders,
  page,
  total,
}: OrdersWorkspaceProps) {
  const timeZone = useTimeZone();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const server = useUrlPaging(page);
  const table = useDataTable("orders", orderColumns, { server });
  const selected = orders.find((order) => order.id === selectedId) || null;

  const search = useTableSearch();
  const shown = search.filter(orders, (order) => [
    ...orderSearchFields(order),
    ...(order.timeline ?? []).map((entry) => entry.id),
  ]);
  const searchBox = (
      <div className="mt-8 flex">
        <TableSearch
          value={search.query}
          onChange={search.setQuery}
          placeholder="Search orders by number, name, email or product…"
        />
      </div>
  );

  if (shown.length === 0) {
    return (
      <>
        {searchBox}
        <div
          className={`${dashboardCardClass} mt-3 px-6 py-14 text-center text-sm text-muted`}
        >
          {search.pending
            ? "Searching…"
            : search.query
              ? "No orders match your search."
              : "No orders in this period."}
        </div>
      </>
    );
  }

  return (
    <>
      {searchBox}
      <DataTableFrame table={table} total={total} className="mt-3">
        <table className="text-left text-sm" style={table.tableStyle}>
          <DataTableColgroup table={table} />
          <thead>
            <tr className="border-b border-border text-sm text-muted">
              {table.visibleColumns.map((column) => (
                <DataTableHeadCell
                  key={column.id}
                  table={table}
                  column={column}
                />
              ))}
              <DataTableSettingsHeadCell table={table} />
            </tr>
          </thead>
          <tbody>
            {shown.map((order) => (
              <tr
                key={order.id}
                className="group/row cursor-pointer border-b border-border transition last:border-0 hover:bg-[#fafafd]"
                onClick={() => setSelectedId(order.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedId(order.id);
                  }
                }}
                tabIndex={0}
              >
                {table.isVisible("date") && (
                  <td className="truncate px-4 py-3 text-muted">
                    {formatOrderListDate(order.createdAt, timeZone)}
                  </td>
                )}
                {table.isVisible("status") && (
                  <td className="px-4 py-3">
                    <StatusBadge status={order.status} />
                  </td>
                )}
                {table.isVisible("customer") && (
                  <td className="overflow-hidden px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CustomerAvatar
                        name={order.customerName}
                        email={order.customerEmail}
                        avatarUrl={order.customerAvatarUrl}
                        size="xs"
                      />
                      <span className="truncate font-medium text-[#2a2a33]">
                        {order.customerName}
                      </span>
                    </div>
                  </td>
                )}
                {table.isVisible("source") && (
                  <td className="truncate px-4 py-3" title={order.source}>
                    {order.source ?? "—"}
                  </td>
                )}
                {table.isVisible("city") && (
                  <td className="truncate px-4 py-3" title={order.city}>
                    {order.city ?? "—"}
                  </td>
                )}
                {table.isVisible("country") && (
                  <td className="truncate px-4 py-3" title={order.country}>
                    {order.country ?? "—"}
                  </td>
                )}
                {table.isVisible("product") && (
                  <td className="truncate px-4 py-3" title={order.productName}>
                    {order.productName}
                  </td>
                )}
                {table.isVisible("revenue") && (
                  <td className="truncate px-4 py-3 text-right tabular-nums font-medium">
                    {formatMoney(order.amount, order.currency)}
                  </td>
                )}
                <DataTableSettingsCell />
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableFrame>

      {selected && (
        <OrderDetailDrawer
          order={selected}
          onClose={() => setSelectedId(null)}
        />
      )}
    </>
  );
}
