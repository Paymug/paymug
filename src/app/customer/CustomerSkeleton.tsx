"use client";

import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { PackageIcon, RepeatIcon, Store01Icon } from "@hugeicons/core-free-icons";
import { ButtonSkeleton, FieldSkeleton, Line, Skeleton } from "@/components/Skeleton";
import {
  TableSkeleton,
  type SkeletonColumn,
} from "@/components/dashboard/data-table/TableSkeleton";
import { stripSandboxPrefix } from "@/lib/store-mode.utils";
import { CustomerAccountMenu } from "./account/CustomerAccountMenu";
import { CustomerLoadingFrame } from "./CustomerPortalFrame";

const card = "rounded-xl border border-[#e8e8ee] bg-white";
const panel = "rounded-2xl border border-[#e8e8ee] bg-white";
const page = "mx-auto w-full max-w-[74rem] pt-2";
const copy = "mt-3 max-w-2xl text-sm leading-6 text-[#85859d]";
const purchaseGrid =
  "md:grid-cols-[minmax(0,1.5fr)_minmax(8rem,.7fr)_minmax(7rem,.55fr)_7rem_2rem]";

const titles: Record<string, string> = {
  "/customer": "Customer portal",
  "/customer/affiliate": "Affiliate overview",
  "/customer/affiliate/products": "Affiliate products",
  "/customer/affiliate/payouts": "Affiliate payouts",
};

const productColumns: SkeletonColumn[] = [
  { head: "w-16", kind: "image" },
  { label: "Product", cell: "max-w-72" },
  { label: "Store" },
  { label: "Price" },
  { label: "Commission", kind: "two" },
  { label: "Referral ID", kind: "mono" },
  { head: "w-14" , kind: "empty" },
];

const payoutColumns: SkeletonColumn[] = [
  { label: "Report" },
  { label: "Created" },
  { label: "Paid" },
  { label: "Status", kind: "badge" },
  { label: "Amount", head: "text-right" },
];

function Heading({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-[#85859d]">{description}</p>
    </div>
  );
}

function AccountContent({ path }: { path: string }) {
  if (path === "/customer/account/password") {
    return (
      <section className={`${card} p-5 sm:p-6`} aria-busy="true">
        <Heading
          title="Password"
          description="Set the password used to sign in to your customer portal."
        />
        <div className="mt-6 space-y-3">
          <FieldSkeleton label="New password" />
          <FieldSkeleton label="Confirm password" />
          <div className="flex justify-end pt-2">
            <ButtonSkeleton width="w-40" />
          </div>
        </div>
      </section>
    );
  }
  if (path === "/customer/account/email-preferences") {
    return (
      <section className={`${card} p-5 sm:p-6`} aria-busy="true">
        <div className="border-b border-[#eeeeF2] pb-5">
          <Heading
            title="Email preferences"
            description="Choose which optional messages you receive from each store."
          />
        </div>
        <div className="py-6">
          <Line size="base" width="w-40" />
          <div className="mt-3 divide-y divide-[#eeeeF2]">
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center justify-between gap-5 py-4">
                <div>
                  <Line width="w-40" />
                  <Line size="xs" width="w-64" className="mt-1 !h-5" />
                </div>
                <Skeleton className="h-6 w-11 shrink-0 rounded-full" />
              </div>
            ))}
          </div>
          <div className="mt-4">
            <ButtonSkeleton width="w-36" />
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={`${card} p-5 sm:p-6`} aria-busy="true">
      <Heading
        title="Profile details"
        description="Your name and image appear in your customer portal."
      />
      <div className="mt-6 flex items-center gap-4 border-b border-[#eeeeF2] pb-6">
        <Skeleton className="h-20 w-20 shrink-0 rounded-full" />
        <div>
          <p className="text-sm font-semibold">Profile image</p>
          <p className="mt-1 max-w-sm text-xs leading-5 text-[#85859d]">
            JPEG, PNG, or WebP. Maximum file size 1 MB.
          </p>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <FieldSkeleton label="Name" />
        <FieldSkeleton label="Email" />
      </div>
      <p className="mt-2 text-xs text-[#9292a3]">
        Your email is tied to your purchase history and cannot be changed.
      </p>
      <div className="mt-6 flex justify-end">
        <ButtonSkeleton width="w-32" />
      </div>
    </section>
  );
}

function PageContent({ path }: { path: string }) {
  if (path.startsWith("/customer/account")) {
    return (
      <div className={page}>
        <p className={copy}>
          Manage your profile, password, email preferences, and portal access.
        </p>
        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,18rem)]">
          <div className="min-w-0">
            <AccountContent path={path} />
          </div>
          <div className="lg:sticky lg:top-6 lg:self-start">
            <CustomerAccountMenu />
          </div>
        </div>
      </div>
    );
  }
  if (path === "/customer/affiliate/products") {
    return (
      <div className={`${page} pb-12`}>
        <TableSkeleton
          local
          tableId="customer-affiliate-products"
          columns={productColumns}
          tableClassName="w-full min-w-[56rem] text-left text-sm"
          headRowClassName="border-b border-[#e8e8ee] bg-[#fafafd] text-[#85859d]"
        />
      </div>
    );
  }
  if (path === "/customer/affiliate/payouts") {
    return (
      <div className={`${page} pb-12`}>
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#b08500]">
            Affiliate payouts
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
            Payout reports
          </h2>
          <p className="mt-2 text-sm text-[#85859d]">
            Track commission reports and their payment status.
          </p>
        </div>
        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          {["Reports", "Total paid", "Unpaid earnings"].map((label) => (
            <div key={label} className={`${card} p-5`}>
              <p className="text-sm text-[#85859d]">{label}</p>
              <Line size="2xl" width="w-20" className="mt-3" />
            </div>
          ))}
        </div>
        <TableSkeleton
          local
          tableId="customer-affiliate-payouts"
          className="mt-5 !rounded-2xl"
          columns={payoutColumns}
          tableClassName="w-full min-w-[44rem] text-left text-sm"
          headClassName="bg-[#fafafd] text-[#85859d]"
          headRowClassName="border-b border-[#e8e8ee]"
          headCellClassName="px-5 py-3 font-medium"
          cellClassName="px-5 py-4"
        />
      </div>
    );
  }
  if (path === "/customer/affiliate") {
    return (
      <div className={page}>
        <div className="mt-7 space-y-6 pb-12">
          <section className={`${panel} p-5 sm:p-6`}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Processed purchases</p>
                <p className="mt-1 text-sm text-[#85859d]">
                  Attributed purchases processed over the last 30 days.
                </p>
              </div>
              <Line size="3xl" width="w-12" />
            </div>
            <Skeleton className="mt-5 h-[260px] w-full rounded-xl" />
          </section>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,.78fr)_minmax(0,1.22fr)]">
            <section className={`${panel} p-5 sm:p-6`}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Link clicks</p>
                  <p className="mt-1 text-xs text-[#85859d]">Last 14 days</p>
                </div>
                <Line size="2xl" width="w-10" />
              </div>
              <Skeleton className="mt-5 h-[155px] w-full rounded-xl" />
            </section>
            <section className={`${panel} overflow-hidden`}>
              <div className="border-b border-[#eeeeF2] px-5 py-4 sm:px-6">
                <h3 className="text-sm font-semibold">Recent processed purchases</h3>
              </div>
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex items-center justify-between gap-4 border-b border-[#eeeeF2] px-5 py-3.5 last:border-b-0 sm:px-6">
                  <div>
                    <Line width="w-40" />
                    <Line size="xs" width="w-28" className="mt-0.5" />
                  </div>
                  <Line width="w-16" />
                </div>
              ))}
            </section>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-[74rem]">
      <section className="pt-2">
        <p className={copy}>
          Review payments, revisit product details, and access every benefit
          included with your purchases.
        </p>
        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          {[
            { label: "Purchases", icon: PackageIcon },
            { label: "Active subscriptions", icon: RepeatIcon },
            { label: "Stores", icon: Store01Icon },
          ].map(({ label, icon }) => (
            <div key={label} className={`${card} p-4`}>
              <div className="flex items-center justify-between">
                <p className="text-sm text-[#85859d]">{label}</p>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#fff6d1] text-[#9b7600]">
                  <HugeiconsIcon icon={icon} size={17} />
                </span>
              </div>
              <Line size="2xl" width="w-12" className="mt-4" />
            </div>
          ))}
        </div>
      </section>
      <section className="pt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.025em]">
              Purchase summary
            </h2>
            <p className="mt-1 text-sm text-[#85859d]">
              Select a purchase to see its payment and product details.
            </p>
          </div>
          <Line width="w-14" />
        </div>
        <div className={`${card} mt-5 overflow-hidden`}>
          <div className={`hidden gap-4 border-b border-[#eeeeF2] bg-[#fafafd] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9999aa] md:grid ${purchaseGrid}`}>
            <span>Product</span>
            <span>Purchased</span>
            <span>Payment</span>
            <span>Status</span>
            <span />
          </div>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-[#eeeeF2] px-4 py-4 last:border-b-0 md:px-5 ${purchaseGrid}`}>
              <span className="flex min-w-0 items-center gap-3">
                <Skeleton className="h-11 w-11 shrink-0 rounded-lg" />
                <span className="min-w-0">
                  <Line width="w-40" />
                  <Line size="xs" width="w-48" className="mt-0.5" />
                </span>
              </span>
              <Line width="w-24" className="!hidden md:!flex" />
              <Line width="w-16" className="!hidden md:!flex" />
              <Skeleton className="hidden h-6 w-14 rounded-full md:block" />
              <Skeleton className="h-8 w-8 rounded-full" />
              <span className="col-span-2 pl-14 md:hidden">
                <Line size="xs" width="w-40" />
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/**
 * Loading view of the customer page at the current address. `bare` renders only
 * the account section, inside the frame the account layout already shows.
 */
export function CustomerSkeleton({ bare = false }: { bare?: boolean }) {
  const path = stripSandboxPrefix(usePathname());
  if (path === "/customer/login") return null;
  if (bare) return <AccountContent path={path} />;
  return (
    <CustomerLoadingFrame
      title={titles[path] ?? "Account settings"}
      affiliateEnabled={path.startsWith("/customer/affiliate")}
    >
      <PageContent path={path} />
    </CustomerLoadingFrame>
  );
}
