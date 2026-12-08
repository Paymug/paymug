"use client";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight02Icon,
  PackageIcon,
  RepeatIcon,
  Store01Icon,
} from "@hugeicons/core-free-icons";

import { useBrowserTimeZone } from "@/components/use-browser-time-zone";
import { formatDateInTimeZone } from "@/lib/timezone";
import { useState } from "react";
import { formatMoney } from "@/lib/format";
import type { CustomerPortalPurchase } from "@/lib/customer-portal.types";
import { CustomerPortalFrame } from "./CustomerPortalFrame";
import { CustomerPurchaseModal } from "./CustomerPurchaseModal";
import { CustomerSubscriptionCancel } from "./CustomerSubscriptionCancel";
import type { CustomerPortalViewProps } from "./CustomerPortalView.types";
import {
  formatCustomerPortalDateTime,
  getCustomerStatusClass,
} from "./customer-portal.utils";
import { modePath } from "@/lib/store-mode.utils";

export function CustomerPortalView({
  customer,
  portal,
  mode = "live",
}: CustomerPortalViewProps) {
  const browserTimeZone = useBrowserTimeZone();
  const [selectedPurchase, setSelectedPurchase] =
    useState<CustomerPortalPurchase | null>(null);
  const activeSubscriptions = portal.subscriptions.filter((subscription) =>
    ["active", "trialing"].includes(subscription.status.toLowerCase()),
  ).length;
  const storeCount = new Set(
    [
      ...portal.purchases.map((purchase) => purchase.storeName),
      ...portal.subscriptions.map((subscription) => subscription.storeName),
    ],
  ).size;

  return (
    <>
      <CustomerPortalFrame
        customer={customer}
        title="Customer portal"
        affiliateEnabled={portal.affiliatesEnabled}
        branding={portal.branding}
      >
        <div className="mx-auto w-full max-w-[74rem]">
          <section id="home" className="scroll-mt-6 pt-2">
            {/* <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#b08500]">
              Welcome back
            </p>
            <h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-[-0.04em] text-[#2f2f38] sm:text-4xl">
              Everything you&apos;ve purchased, in one place.
            </h2> */}
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#85859d]">
              Review payments, revisit product details, and access every benefit
              included with your purchases.
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              {[
                {
                  label: "Purchases",
                  value: portal.purchases.length,
                  icon: PackageIcon,
                },
                {
                  label: "Active subscriptions",
                  value: activeSubscriptions,
                  icon: RepeatIcon,
                },
                {
                  label: "Stores",
                  value: storeCount,
                  icon: Store01Icon,
                },
              ].map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="rounded-xl border border-[#e8e8ee] bg-white p-4"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-[#85859d]">{label}</p>
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#fff6d1] text-[#9b7600]">
                      <HugeiconsIcon icon={Icon} size={17} />
                    </span>
                  </div>
                  <p className="mt-4 text-2xl font-semibold tracking-tight">
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section id="purchases" className="scroll-mt-6 pt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.025em]">
                  Purchase summary
                </h2>
                <p className="mt-1 text-sm text-[#85859d]">
                  Select a purchase to see its payment and product details.
                </p>
              </div>
              <span className="text-sm font-medium text-[#85859d]">
                {portal.purchases.length} total
              </span>
            </div>

            <div className="mt-5 overflow-hidden rounded-xl border border-[#e8e8ee] bg-white">
              {portal.purchases.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <HugeiconsIcon icon={PackageIcon} size={30} className="mx-auto text-[#b8b8c6]" />
                  <p className="mt-3 text-sm font-semibold">No purchases found</p>
                  <p className="mt-1 text-sm text-[#85859d]">
                    Completed purchases associated with this email will appear here.
                  </p>
                </div>
              ) : (
                <>
                  <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(8rem,.7fr)_minmax(7rem,.55fr)_7rem_2rem] gap-4 border-b border-[#eeeeF2] bg-[#fafafd] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9999aa] md:grid">
                    <span>Product</span>
                    <span>Purchased</span>
                    <span>Payment</span>
                    <span>Status</span>
                    <span />
                  </div>
                  {portal.purchases.map((purchase) => (
                    <button
                      key={purchase.id}
                      type="button"
                      onClick={() => setSelectedPurchase(purchase)}
                      className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-[#eeeeF2] px-4 py-4 text-left transition last:border-b-0 hover:bg-[#fcfcfd] md:grid-cols-[minmax(0,1.5fr)_minmax(8rem,.7fr)_minmax(7rem,.55fr)_7rem_2rem] md:px-5"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        {purchase.productImageUrl ? (
                          <img
                            src={purchase.productImageUrl}
                            alt=""
                            className="h-11 w-11 shrink-0 rounded-lg border border-[#ededf2] object-cover"
                          />
                        ) : (
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#fff6d1] text-[#9b7600]">
                            <HugeiconsIcon icon={PackageIcon} size={20} />
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-[#34343e]">
                            {purchase.productName}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-[#85859d]">
                            {purchase.storeName} · {purchase.id}
                          </span>
                        </span>
                      </span>
                      <span className="hidden text-sm text-[#696978] md:block">
                        {formatDateInTimeZone(
                          purchase.paidAt || purchase.createdAt,
                          browserTimeZone,
                        )}
                      </span>
                      <span className="hidden text-sm font-semibold md:block">
                        {formatMoney(purchase.amount, purchase.currency)}
                      </span>
                      <span
                        className={`hidden w-fit rounded-full px-2.5 py-1 text-xs font-semibold capitalize md:inline-flex ${getCustomerStatusClass(purchase.status)}`}
                      >
                        {purchase.status}
                      </span>
                      <span className="grid h-8 w-8 place-items-center rounded-full text-[#9999aa] transition group-hover:bg-[#fff6d1] group-hover:text-[#9b7600]">
                        <HugeiconsIcon icon={ArrowRight02Icon} size={16} />
                      </span>
                      <span className="col-span-2 flex items-center gap-2 pl-14 text-xs text-[#85859d] md:hidden">
                        <span>{formatMoney(purchase.amount, purchase.currency)}</span>
                        <span>·</span>
                        <span>{formatCustomerPortalDateTime(purchase.paidAt || purchase.createdAt, browserTimeZone)}</span>
                      </span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </section>

          <section id="invoices" className="scroll-mt-6 pt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold tracking-[-0.025em]">
                  Invoices
                </h2>
                <p className="mt-1 text-sm text-[#85859d]">
                  View, pay, or download your invoices.
                </p>
              </div>
              <span className="text-sm font-medium text-[#85859d]">
                {portal.invoices.length} total
              </span>
            </div>
            <div className="mt-5 overflow-hidden rounded-xl border border-[#e8e8ee] bg-white">
              {portal.invoices.length === 0 ? (
                <p className="p-6 text-sm text-[#85859d]">
                  No invoices yet.
                </p>
              ) : (
                portal.invoices.map((invoice) => (
                  <div
                    key={invoice.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#eeeeF2] px-4 py-4 last:border-b-0 md:px-5"
                  >
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="truncate text-sm font-semibold text-[#34343e]">
                        {invoice.productName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#85859d]">
                        {invoice.number} · {invoice.storeName} ·{" "}
                        {formatDateInTimeZone(invoice.createdAt, browserTimeZone)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold">
                      {formatMoney(invoice.amount, invoice.currency)}
                    </span>
                    <span
                      className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${getCustomerStatusClass(invoice.status)}`}
                    >
                      {invoice.status}
                    </span>
                    <div className="flex items-center gap-2">
                      {invoice.payable && (
                        <a
                          href={modePath(mode, `/api/invoices/${encodeURIComponent(invoice.id)}/pay`)}
                          className="rounded-lg bg-[#ffd84d] px-3 py-1.5 text-xs font-semibold text-[#2a2a33] transition hover:bg-[#ffcf1f]"
                        >
                          Pay now
                        </a>
                      )}
                      <a
                        href={modePath(mode, `/invoices/${encodeURIComponent(invoice.id)}`)}
                        className="rounded-lg border border-[#e0e0e8] px-3 py-1.5 text-xs font-semibold text-[#34343e] transition hover:bg-[#f7f7f8]"
                      >
                        View
                      </a>
                      <a
                        href={modePath(mode, `/api/invoices/${encodeURIComponent(invoice.id)}/download`)}
                        className="rounded-lg border border-[#e0e0e8] px-3 py-1.5 text-xs font-semibold text-[#34343e] transition hover:bg-[#f7f7f8]"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section id="subscriptions" className="scroll-mt-6 pt-12">
            <h2 className="text-xl font-semibold tracking-[-0.025em]">
              Subscriptions
            </h2>
            <p className="mt-1 text-sm text-[#85859d]">
              Your recurring plans and their latest status.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {portal.subscriptions.length ? (
                portal.subscriptions.map((subscription) => (
                  <article
                    key={subscription.id}
                    className="rounded-xl border border-[#e8e8ee] bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#f7f7f8] text-[#77778b]">
                        <HugeiconsIcon icon={RepeatIcon} size={18} />
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${getCustomerStatusClass(subscription.status)}`}
                      >
                        {subscription.status}
                      </span>
                    </div>
                    <p className="mt-5 text-xs font-medium uppercase tracking-wide text-[#9999aa]">
                      {subscription.storeName}
                    </p>
                    <h3 className="mt-1 font-semibold">{subscription.planName}</h3>
                    <p className="mt-3 text-sm text-[#696978]">
                      {subscription.amount !== undefined
                        ? `$${subscription.amount.toFixed(2)}`
                        : "Price unavailable"}
                      {subscription.interval ? ` / ${subscription.interval}` : ""}
                    </p>
                    {subscription.cancellable && (
                      <CustomerSubscriptionCancel
                        subscriptionId={subscription.id}
                        planName={subscription.planName}
                      />
                    )}
                  </article>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-[#dedee6] p-6 text-sm text-[#85859d] sm:col-span-2 xl:col-span-3">
                  No subscriptions associated with this account.
                </div>
              )}
            </div>
          </section>

        </div>
      </CustomerPortalFrame>

      {selectedPurchase && (
        <CustomerPurchaseModal
          purchase={selectedPurchase}
          onClose={() => setSelectedPurchase(null)}
        />
      )}
    </>
  );
}
