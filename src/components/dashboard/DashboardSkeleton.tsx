"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CreditCardIcon,
  PlusSignIcon,
  Rocket01Icon,
  Search01Icon,
  Settings02Icon,
  Store01Icon,
} from "@hugeicons/core-free-icons";
import { DashboardNav } from "@/components/DashboardNav";
import {
  ButtonSkeleton,
  FieldSkeleton,
  Line,
  ListSkeleton,
  Skeleton,
  StatsSkeleton,
} from "@/components/Skeleton";
import { Button } from "@/components/ui";
import { stripSandboxPrefix } from "@/lib/store-mode.utils";
import { DashboardShell } from "./DashboardShell";
import { DashboardTopbar } from "./DashboardTopbar";
import { EnvironmentCopyMenu } from "./EnvironmentCopyMenu";
import { FeatureImportButton } from "./FeatureImportButton";
import { SectionHeader } from "./SectionHeader";
import { SectionLayout } from "./SectionLayout";
import {
  customerColumns,
  licenseColumns,
  orderColumns,
  productColumns,
  subscriptionColumns,
} from "./data-table/columns";
import {
  ManagedTableSkeleton,
  TableSkeleton,
  type CellKind,
  type SkeletonColumn,
} from "./data-table/TableSkeleton";
import { getDashboardFeature } from "./dashboard-feature.config";
import type { DashboardFeatureConfig } from "./DashboardFeaturePage.types";
import {
  dashboardButtonBaseClass,
  dashboardCardClass,
  dashboardPageClass,
  dashboardPageCopyClass,
} from "./dashboard.styles";

const primaryButtonClass = `${dashboardButtonBaseClass} bg-accent text-dark hover:bg-accent-hover`;
const outlineButtonClass = `${dashboardButtonBaseClass} border border-[#dddde7] bg-white text-[#555568]`;

function Page({
  copy,
  className = "",
  children,
}: {
  copy?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`${dashboardPageClass} ${className}`} aria-busy="true">
      {copy && <p className={dashboardPageCopyClass}>{copy}</p>}
      {children}
    </div>
  );
}

function Header({ copy, children }: { copy: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className={dashboardPageCopyClass}>{copy}</p>
      </div>
      {children}
    </div>
  );
}

function AddButton({ label }: { label?: string }) {
  return (
    <Button type="button">
      <HugeiconsIcon icon={PlusSignIcon} size={15} aria-hidden strokeWidth={2} />
      {label}
    </Button>
  );
}

function Switch() {
  return <Skeleton className="h-6 w-11 shrink-0 rounded-full" />;
}

const customerKinds: Record<string, CellKind> = {
  name: "avatar-two",
  status: "badge",
};
const orderKinds: Record<string, CellKind> = {
  status: "badge",
  customer: "avatar",
};
const licenseKinds: Record<string, CellKind> = {
  license: "mono",
  status: "badge",
  customer: "avatar-two",
};

export function SubscriptionsSkeleton() {
  return (
    <div className="mt-3" aria-busy="true">
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-6">
          <Line width="w-44" />
          <Line width="w-20" />
        </div>
        <div className="flex items-center gap-5 text-sm text-[#85859d]">
          <Line width="w-16" />
          <Line width="w-16" />
        </div>
      </div>
      <Skeleton className="mt-5 h-[220px] w-full rounded-xl" />
      <div className="mt-2 flex justify-between">
        <Line width="w-20" />
        <Line width="w-20" />
      </div>
      <div className={`${dashboardCardClass} mt-6 grid grid-cols-2 overflow-hidden lg:grid-cols-4`}>
        {[
          "Total subscriptions",
          "New subscriptions",
          "Active subscriptions",
          "Subscription churn rate",
        ].map((label) => (
          <div key={label} className="border-r border-t-2 border-r-[#e8e8ee] border-t-transparent px-7 py-6 last:border-r-0">
            <Line size="3xl" width="w-16" />
            <p className="mt-2 text-sm text-[#85859d]">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex min-w-56 flex-1 items-center">
          <HugeiconsIcon icon={Search01Icon} size={18} className="absolute left-0 text-[#9191aa]" aria-hidden />
          <p className="py-2 pl-8 text-sm text-[#9191aa]">
            Search subscriptions by product, name or email…
          </p>
        </div>
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-1.5 text-sm text-[#85859d]">
            <span>Status:</span>
            <Line width="w-28" />
          </div>
          <span className="text-sm font-medium text-[#3a3a45]">Export</span>
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>
      <ManagedTableSkeleton
        tableId="subscriptions"
        columns={subscriptionColumns}
        kinds={{ status: "badge", customer: "avatar" }}
        className="mt-3"
      />
    </div>
  );
}

export function FeatureListSkeleton({
  feature,
}: {
  feature: DashboardFeatureConfig;
}) {
  const selectable = feature.key === "customers" || feature.key === "campaigns";
  const columns: SkeletonColumn[] = [
    ...(selectable ? [{ kind: "box" as const, head: "w-12" }] : []),
    ...feature.listFields.map((field) => ({
      label: field.label,
      kind: (field.source === "status" ? "badge" : "text") as CellKind,
      cell: "max-w-56",
    })),
    {
      label: "Actions",
      head: "w-24 text-right",
      kind: "icons" as const,
      cell: "[&_span]:!h-8 [&_span]:!w-8",
    },
  ];
  return (
    <TableSkeleton
      stickyActions
      tableId={`feature-${feature.key}`}
      columns={columns}
      minWidth={Math.max(680, (feature.listFields.length + 1) * 140)}
    />
  );
}

export function DiscountsSkeleton() {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 border-b border-[#e8e8ee] px-1 py-3">
        <div className="flex min-w-48 flex-1 items-center gap-2 text-sm text-[#85859d]">
          <HugeiconsIcon icon={Search01Icon} size={16} aria-hidden />
          Search discounts by name or code…
        </div>
        <div className="flex items-center gap-2 py-1 text-sm text-[#85859d]">
          Status: <Line width="w-12" />
        </div>
      </div>
      <TableSkeleton
        stickyActions
        tableId="discounts"
        minWidth={760}
        columns={[
          { label: "Name" },
          { label: "Code", kind: "mono" },
          { label: "Status", kind: "badge" },
          { label: "Products" },
          { label: "Amount" },
          { label: "Redemptions", head: "text-right" },
          { head: "w-14", kind: "icon" },
        ]}
      />
    </div>
  );
}

export const apiKeyColumns: SkeletonColumn[] = [
  { label: "Name" },
  { label: "Key" },
  { label: "Permissions", cell: "max-w-64" },
  { label: "Last used" },
  { label: "Status", kind: "badge" },
  { label: "Action", head: "w-20 text-right", kind: "icon" },
];

/** A setup checklist card: numbered steps with a button each. */
function SetupCardSkeleton({ heading = true, rows = 3 }: { heading?: boolean; rows?: number }) {
  return (
    <section className={sectionClass}>
      {heading && (
        <div className="border-b border-[#e8e8ee] px-5 py-4 sm:px-6">
          <Line size="lg" width="w-40" />
          <Line width="w-80" className="mt-1" />
        </div>
      )}
      <ol>
        {Array.from({ length: rows }, (_, row) => (
          <li key={row} className="flex flex-col items-start gap-4 border-b border-[#f0f0f4] px-5 py-5 last:border-b-0 sm:flex-row sm:px-6">
            <Skeleton className="mt-1 h-10 w-10 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <Line size="base" width="w-48" />
              <Line width="w-3/4" className="mt-1" />
            </div>
            <Skeleton className="h-9 w-32 rounded-lg" />
          </li>
        ))}
      </ol>
    </section>
  );
}

function FeatureSkeleton({ feature }: { feature: DashboardFeatureConfig }) {
  if (feature.key === "api-keys") {
    return (
      <Page copy={feature.description}>
        <div className="mt-6">
          <div className={`${dashboardCardClass} mb-4 p-4 text-sm leading-5 text-[#85859d]`}>
            Authenticate with <code>Authorization: Bearer YOUR_KEY</code>.
            <Line width="w-96" />
          </div>
          <div className="flex justify-end">
            <AddButton label="Create key" />
          </div>
          <TableSkeleton stickyActions tableId="api-keys" columns={apiKeyColumns} minWidth={800} rows={3} className="mt-3" />
        </div>
      </Page>
    );
  }
  return (
    <Page copy={feature.description}>
      <div className="mt-6">
        <div className="pointer-events-none flex items-start justify-end gap-2">
          {feature.allowCreate && <AddButton label={feature.createLabel} />}
          {feature.allowImport &&
            (feature.key === "customers" ||
              feature.key === "affiliates" ||
              feature.key === "subscribers") && (
              <FeatureImportButton feature={feature.key} onImported={async () => {}} />
            )}
          {(feature.key === "customers" || feature.key === "campaigns") && (
            <EnvironmentCopyMenu kind={feature.key} selectedIds={[]} environment="sandbox" />
          )}
        </div>
        {feature.key === "subscriptions" ? (
          <SubscriptionsSkeleton />
        ) : (
          <div className="mt-3">
            {feature.key === "discounts" ? (
              <DiscountsSkeleton />
            ) : (
              <FeatureListSkeleton feature={feature} />
            )}
          </div>
        )}
      </div>
    </Page>
  );
}

const settingsItems = [
  { href: "/dashboard/settings", label: "Profile", icon: Settings02Icon },
  { href: "/dashboard/settings/growth", label: "Growth", icon: Rocket01Icon },
  { href: "/dashboard/settings/status", label: "Store status", icon: Store01Icon },
];

const sectionClass = "overflow-hidden rounded-2xl border border-[#e8e8ee] bg-white";

function CardHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="border-b border-[#e8e8ee] px-5 py-4 sm:px-6">
      <h2 className="text-lg font-semibold text-[#333]">{title}</h2>
      <p className="mt-1 text-sm text-[#85859d]">{description}</p>
    </div>
  );
}

function settingsContent(path: string) {
  if (path === "/dashboard/settings/growth") {
    return (
      <div className="space-y-8">
        {[
          ["Affiliates", "Track referred orders and calculate commissions automatically."],
          ["Email campaigns", "Create and send campaigns to your subscribed audience."],
          ["Visitor analytics", "Measure storefront visits, sources, devices, operating systems, cities, and countries without storing IP addresses."],
          ["Display purchases", "Show the number of completed purchases on product cards and product pages."],
          ["Abandonment popup", "Show a one-question survey when a visitor is about to leave checkout without completing an order."],
        ].map(([title, description]) => (
          <section key={title} className={sectionClass}>
            <div className="flex items-start justify-between gap-5 px-5 py-5 sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-[#333]">{title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-[#85859d]">{description}</p>
              </div>
              <Switch />
            </div>
          </section>
        ))}
        <ButtonSkeleton width="w-32" />
      </div>
    );
  }
  if (path === "/dashboard/settings/status") {
    return (
      <section className="mt-6 overflow-hidden rounded-2xl border border-red-200 bg-white">
        <CardHeading title="Store status" description="Deactivate this store without deleting its records or configuration." />
        <div className="space-y-4 px-5 py-5 sm:px-6">
          <p className="text-sm leading-6 text-[#696978]">
            The storefront will become unavailable and you’ll switch to another
            active store. You can reactivate it from the store menu.
          </p>
          <ButtonSkeleton width="w-36" />
        </div>
      </section>
    );
  }
  return (
    <>
      <p className="py-6 text-sm leading-relaxed text-[#74748f]">
        Update your account profile.
      </p>
      <section className={sectionClass}>
        <CardHeading title="Profile" description="Manage the personal details connected to your account." />
        <div className="space-y-4 px-5 py-5 sm:px-6">
          <FieldSkeleton label="Your name" />
          <FieldSkeleton label="Email" />
          <FieldSkeleton label="Time zone" hint="Used for analytics, orders, and other dates in your dashboard." />
          <Line width="w-44" />
          <ButtonSkeleton width="w-32" />
        </div>
      </section>
    </>
  );
}

function paymentsContent(path: string) {
  if (path === "/dashboard/settings/payments") {
    return (
      <>
        <p className="py-6 text-sm text-[#74748f]">
          Choose which methods customers see at checkout.
        </p>
        <div className={dashboardCardClass}>
          <ListSkeleton />
        </div>
        <p className="mt-2 text-sm text-[#85859d]">
          Set up a method to be able to tick it. Products can pick their own.
        </p>
      </>
    );
  }
  if (path === "/dashboard/settings/payments/currency") {
    return (
      <>
        <p className="py-6 text-sm text-[#74748f]">
          Used when a payment method only takes another currency, such as bank
          transfer in VND.
        </p>
        <section className="space-y-4 rounded-2xl border border-[#e8e8ee] bg-white p-6">
          <Skeleton className="h-11 w-full rounded-xl" />
          <ButtonSkeleton width="w-36" />
          <ButtonSkeleton width="w-24" />
        </section>
      </>
    );
  }
  return (
    <div className={`${dashboardCardClass} mt-6`}>
      <ListSkeleton rows={4} />
    </div>
  );
}

/** Menu of a sectioned area, shown when the area itself is still loading. */
function Section({
  bare,
  menu,
  children,
}: {
  bare: boolean;
  menu: Omit<React.ComponentProps<typeof SectionLayout>, "children">;
  children: React.ReactNode;
}) {
  if (bare) return <div aria-busy="true">{children}</div>;
  return (
    <SectionLayout {...menu}>
      <div aria-busy="true">{children}</div>
    </SectionLayout>
  );
}

/** Filter row of the overview and analytics pages. */
function ChartFilters() {
  return (
    <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b border-[#e8e8ee]">
      <div className="flex flex-wrap items-center gap-7">
        <Line width="w-24" />
        <Line width="w-48" />
        <Line width="w-24" />
      </div>
      <div className="flex items-center gap-5 text-xs text-[#74748f]">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-accent" />
          Current period
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-5 border-t-2 border-dashed border-[#a3a3ad]" />
          Last period
        </span>
        <Skeleton className="h-5 w-5" />
      </div>
    </div>
  );
}

function PrimaryChart() {
  return (
    <section className="pt-8">
      <Skeleton className="h-[30px] w-32" />
      <Line width="w-44" className="mt-2" />
      <Skeleton className="mt-7 h-[260px] w-full rounded-xl" />
    </section>
  );
}

function DashboardPageSkeleton({ path, bare }: { path: string; bare: boolean }) {
  if (path === "/dashboard") {
    return (
      <Page>
        <ChartFilters />
        <PrimaryChart />
        <section className="mt-10">
          <div className="grid border-l border-t border-[#e8e8ee] md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, item) => (
              <article key={item} className="flex min-h-72 flex-col border-b border-[#e8e8ee] p-6 lg:border-r lg:nth-[3n]:border-r-0">
                <Line width="w-24" />
                <Line size="2xl" width="w-20" className="mt-3" />
                <Line size="xs" width="w-32" className="mt-2" />
                <Skeleton className="mt-4 min-h-28 w-full flex-1" />
              </article>
            ))}
          </div>
        </section>
      </Page>
    );
  }
  if (path === "/dashboard/analytics") {
    return (
      <Page>
        <ChartFilters />
        <PrimaryChart />
        <div className="mt-10 grid grid-cols-1 border-l border-t border-[#e8e8ee] md:grid-cols-2 lg:grid-cols-3">
          {["Pages", "Sources", "Devices", "Operating systems", "Cities", "Countries"].map((title) => (
            <section key={title} className="flex h-80 min-w-0 flex-col overflow-hidden border-b border-r border-[#e8e8ee] bg-white">
              <h2 className="border-b border-[#e8e8ee] px-5 py-4 text-base font-semibold">{title}</h2>
              <div className="divide-y divide-[#ededf2]">
                {[0, 1, 2, 3, 4].map((row) => (
                  <div key={row} className="flex items-center justify-between gap-4 px-5 py-3">
                    <Line width={row % 2 ? "w-24" : "w-32"} />
                    <Line width="w-8" />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </Page>
    );
  }
  if (path === "/dashboard/products") {
    return (
      <Page>
        <Header copy="Digital products your customers can buy.">
          <div className="flex items-center gap-2">
            <Link href="/dashboard/products/abandonment" className={outlineButtonClass}>
              View abandonment
            </Link>
            <Link href="/dashboard/products/new" className={primaryButtonClass}>
              New product
            </Link>
            <div className="pointer-events-none">
              <EnvironmentCopyMenu kind="products" selectedIds={[]} environment="sandbox" />
            </div>
          </div>
        </Header>
        <StatsSkeleton labels={["Products", "Sales", "Revenue"]} />
        <ManagedTableSkeleton
          tableId="products"
          columns={productColumns}
          kinds={{ status: "badge" }}
          leading="image"
          action="icons"
          trailingWidth={96}
          className="mt-6"
        />
      </Page>
    );
  }
  if (path === "/dashboard/products/abandonment") {
    return (
      <Page>
        <p className="text-sm font-medium text-[#85859d]">← Back to products</p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Abandonment responses</h1>
            <p className={`${dashboardPageCopyClass} mt-1`}>
              What visitors told you when they left checkout.
            </p>
          </div>
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <TableSkeleton
          tableId="abandonment"
          className="mt-6"
          minWidth={760}
          columns={["Date", "Product", "Email", "Answer", "Updates"].map((label) => ({
            label,
            kind: label === "Updates" ? "badge" : "text",
          }))}
        />
      </Page>
    );
  }
  if (path.startsWith("/dashboard/products/")) {
    return (
      <Page>
        <div className="flex flex-row rounded-2xl border border-[#e8e8ee] divide-[#e8e8ee] lg:divide-x">
          <div className="min-w-0 flex-1 p-6 sm:p-8">
            <p className="text-sm font-medium text-[#333]">Cover photo</p>
            <Line size="xs" width="w-64" className="mt-1" />
            <Skeleton className="mb-6 mt-3 aspect-video w-full rounded-xl" />
            <Line size="2xl" width="w-64" />
            <Line size="2xl" width="w-24" className="mt-3" />
            <Skeleton className="mt-5 min-h-64 w-full rounded-xl" />
          </div>
          <div className="w-full space-y-5 p-5 lg:max-w-82">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#333]">Published</p>
                <Line size="xs" width="w-40" className="mt-1" />
              </div>
              <Switch />
            </div>
            <FieldSkeleton label="Product name" />
            <FieldSkeleton label="Product URL slug (optional)" />
            <FieldSkeleton label="Categories" />
            <FieldSkeleton label="Price" />
            <FieldSkeleton label="Billing" />
          </div>
        </div>
      </Page>
    );
  }
  if (path === "/dashboard/orders") {
    return (
      <Page copy="Payments that went to your connected gateway.">
        <ManagedTableSkeleton
          tableId="orders"
          columns={orderColumns}
          kinds={orderKinds}
          className="mt-6"
        />
      </Page>
    );
  }
  if (path === "/dashboard/customers" || path.startsWith("/dashboard/customers/")) {
    return (
      <Page>
        <Header copy="The people who purchase from your store." />
        <StatsSkeleton
          labels={["Total customers", "New customers", "Return customer rate"]}
        />
        <ManagedTableSkeleton
          tableId="customers"
          columns={customerColumns}
          kinds={customerKinds}
          action="icon"
          className="mt-6"
        />
      </Page>
    );
  }
  if (path === "/dashboard/licenses") {
    return (
      <Page copy="License keys issued for eligible purchases.">
        <StatsSkeleton
          labels={["Total licenses", "Total activations", "New activations"]}
        />
        <ManagedTableSkeleton
          tableId="licenses"
          columns={licenseColumns}
          kinds={licenseKinds}
          className="mt-6"
        />
      </Page>
    );
  }
  if (path === "/dashboard/invoices") {
    return (
      <Page copy="Invoices you created yourself. Order invoices stay under Orders.">
        <div className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button type="button">
              <HugeiconsIcon icon={PlusSignIcon} size={16} />
              New invoice
            </Button>
          </div>
          <TableSkeleton
            tableId="invoices"
            headClassName="text-xs uppercase tracking-wide text-[#9a9aaf]"
            headRowClassName="border-b border-[#ececf1]"
            headCellClassName="px-4 py-3"
            columns={[
              { label: "Invoice", head: "w-[20%]" },
              { label: "Customer", head: "w-[25%]" },
              { label: "Created", head: "w-[23%]" },
              { label: "Status", kind: "badge", head: "w-[16%]" },
              { label: "Total", head: "w-[16%] text-right" },
            ]}
          />
        </div>
      </Page>
    );
  }
  if (path.startsWith("/dashboard/invoices/")) {
    return (
      <div className="grid min-h-dvh gap-6 p-6 lg:grid-cols-[24rem_minmax(0,1fr)]" aria-busy="true">
        <div className="space-y-4">
          <FieldSkeleton label="Customer" />
          <FieldSkeleton label="Items" />
          <FieldSkeleton label="Payment methods" />
        </div>
        <Skeleton className="h-full min-h-96 w-full rounded-xl" />
      </div>
    );
  }
  if (path === "/dashboard/categories") {
    return (
      <Page>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <p className="text-sm text-[#85859d]">
            Group products into storefront collections with their own public URL.
          </p>
          <Button type="button">
            <HugeiconsIcon icon={PlusSignIcon} size={16} strokeWidth={2} />
            Add category
          </Button>
        </div>
        <TableSkeleton
          tableId="categories"
          className="mt-6"
          minWidth={680}
          headRowClassName="border-b border-[#e8e8ee] text-[#85859d]"
          headCellClassName="px-5 py-3 font-medium"
          cellClassName="px-5 py-4"
          columns={[
            { label: "Name", head: "w-[22%]" },
            { label: "URL", kind: "mono", head: "w-[24%]" },
            { label: "Description", head: "w-[36%]" },
            { head: "w-[18%]", kind: "icons" },
          ]}
        />
      </Page>
    );
  }
  if (path === "/dashboard/pages") {
    return (
      <Page className="pb-8">
        <div className="flex items-end justify-between gap-5">
          <p className="mt-2 text-sm text-[#85859d]">
            Publish stories, policies, guides, and information for your store.
          </p>
          <Link href="/page-editor/new" className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-dark">
            <HugeiconsIcon icon={PlusSignIcon} size={16} strokeWidth={2} /> New page
          </Link>
        </div>
        <div className="mt-8 divide-y divide-[#e8e8ee] border-y border-[#e8e8ee]">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex items-center gap-5 py-5">
              <Skeleton className="h-16 w-24 rounded-lg" />
              <div className="min-w-0 flex-1">
                <Line size="lg" width="w-56" />
                <Line width="w-80" className="mt-1" />
              </div>
              <div>
                <Line size="xs" width="w-16" />
                <Line size="xs" width="w-20" className="mt-1" />
              </div>
            </div>
          ))}
        </div>
      </Page>
    );
  }
  if (path === "/dashboard/notifications") {
    return (
      <Page copy="All past store activity.">
        <div className="overflow-hidden rounded-xl border border-[#e8e8ee] bg-white">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="flex gap-3 border-b border-[#f0f0f4] px-4 py-3">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#f0f0f4]" />
              <span className="min-w-0">
                <Line width="w-48" />
                <Line width="w-72" />
                <Line width="w-20" className="mt-1" />
              </span>
            </div>
          ))}
        </div>
      </Page>
    );
  }
  if (path === "/dashboard/stores") {
    return (
      <Page copy="Create stores and choose which storefront you are managing.">
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="rounded-2xl border border-[#e8e8ee] bg-white p-5">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <Line size="base" width="w-32" className="mt-4" />
                <Line width="w-24" className="mt-1" />
                <div className="mt-4">
                  <ButtonSkeleton />
                </div>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-[#e8e8ee] bg-white p-5 sm:p-6">
            <h2 className="font-semibold">Add another store</h2>
            <FieldSkeleton label="Store name" className="mt-4" />
          </div>
        </div>
      </Page>
    );
  }
  if (path === "/dashboard/automations") {
    return (
      <Page copy="Recover sales with automatic customer follow-ups.">
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div />
          <div className="order-first rounded-2xl border border-[#e8e8ee] bg-white p-5 lg:order-none">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-medium">Abandoned checkout reminder</h2>
              <Switch />
            </div>
            <p className="mt-2 text-sm leading-6 text-[#85859d]">
              Email a signed-in customer one hour after they view a product and
              leave without completing payment.
            </p>
          </div>
        </div>
      </Page>
    );
  }
  if (path === "/dashboard/setup" || path.startsWith("/dashboard/setup/")) {
    const single = path !== "/dashboard/setup";
    return (
      <Section
        bare={bare}
        menu={{ label: "Setup sections", generalHref: "/dashboard/setup" }}
      >
        <SectionHeader
          eyebrow="Store setup"
          title={<Line size="3xl" width="w-72" />}
          description={<Line size="base" width="w-full" />}
        />
        {single ? (
          <SetupCardSkeleton heading={false} />
        ) : (
          <div className="space-y-8">
            <SetupCardSkeleton />
            <SetupCardSkeleton />
          </div>
        )}
      </Section>
    );
  }
  if (settingsItems.some((item) => item.href === path)) {
    return (
      <Section bare={bare} menu={{ label: "Settings", items: settingsItems }}>
        {settingsContent(path)}
      </Section>
    );
  }
  if (path.startsWith("/dashboard/settings/payments")) {
    return (
      <Section
        bare={bare}
        menu={{
          label: "Payment settings",
          generalHref: "/dashboard/settings/payments",
          currencyHref: "/dashboard/settings/payments/currency",
          groups: [{ id: "providers", label: "Providers", icon: CreditCardIcon, items: [] }],
        }}
      >
        {paymentsContent(path)}
      </Section>
    );
  }
  if (path === "/dashboard/settings/store") {
    return (
      <Page copy="Customize how your active store appears to customers." className="!max-w-5xl">
        <section className="mt-6 overflow-hidden rounded-2xl border border-[#e8e8ee] bg-white">
          <Skeleton className="aspect-3/1 w-full rounded-none" />
          <div className="-mt-7 flex flex-col items-center px-5 text-center">
            <Skeleton className="h-14 w-14 rounded-xl ring-4 ring-white" />
            <Line size="xl" width="w-40" className="mt-4" />
            <Line width="w-80" className="mt-2" />
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-56 w-full rounded-xl" />
            ))}
          </div>
        </section>
      </Page>
    );
  }
  if (path === "/dashboard/settings/github") {
    return (
      <Page
        copy="Connect the GitHub account that owns or administers private repositories you want to sell."
        className="!max-w-3xl"
      >
        <section className={`${dashboardCardClass} mt-6 p-6 sm:p-8`}>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">GitHub repository delivery</h2>
              <p className="mt-1 max-w-xl text-sm text-[#85859d]">
                Paymug requests repository access so it can list private
                repositories, invite paid customers with read access, and remove
                that access when their purchase or license becomes invalid.
              </p>
            </div>
            <Skeleton className="h-7 w-28 rounded-full" />
          </div>
          <Skeleton className="mt-6 h-40 w-full rounded-xl" />
          <Skeleton className="mt-6 h-10 w-40 rounded-lg" />
        </section>
      </Page>
    );
  }
  if (path === "/dashboard/settings/webhooks") {
    return (
      <Page copy={getDashboardFeature(["settings", "webhooks"])?.description}>
        <div className="mt-6">
          <div className="flex justify-end">
            <AddButton label="Add webhook" />
          </div>
          <div className={`${dashboardCardClass} mt-3`}>
            <ListSkeleton rows={2} />
          </div>
          <div className="mb-2 mt-8">
            <h2 className="text-base font-semibold">Recent deliveries</h2>
            <p className="mt-1 text-sm text-[#85859d]">
              Request payload, HTTP status, and response from each endpoint.
            </p>
          </div>
          <TableSkeleton
            stickyActions
            tableId="webhook-deliveries"
            minWidth={960}
            columns={["Event", "Endpoint", "Request", "Status", "Response", "Delivered", "Actions"].map((label) => ({
              label,
              kind: label === "Status" || label === "Request" ? "badge" : "text",
            }))}
          />
        </div>
      </Page>
    );
  }
  if (path.startsWith("/dashboard/settings/webhooks/")) {
    return (
      <Page>
        <div className={`${dashboardCardClass} mt-6 max-w-2xl space-y-4 p-5`}>
          <FieldSkeleton label="Name" />
          <FieldSkeleton label="Endpoint URL" />
          <FieldSkeleton label="Auth (optional)" />
          <ButtonSkeleton />
        </div>
      </Page>
    );
  }
  if (path === "/dashboard/settings/license") {
    return (
      <Page className="!max-w-3xl pb-12">
        <section className={sectionClass}>
          <div className="flex items-start gap-4 border-b border-[#e8e8ee] px-5 py-5 sm:px-6">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <div>
              <Line size="lg" width="w-36" />
              <Line size="base" width="w-72" className="mt-1" />
            </div>
          </div>
          <div className="px-5 py-5 sm:px-6">
            <FieldSkeleton label="License key" />
          </div>
        </section>
      </Page>
    );
  }
  if (path === "/dashboard/settings/about") {
    return (
      <Page className="!max-w-3xl pb-12">
        <p className="mx-auto max-w-2xl py-6 text-center text-sm leading-relaxed text-[#74748f]">
          Review the installed version, available updates, and deployment
          configuration.
        </p>
        <section className="rounded-2xl border border-[#e8e8ee] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-sm font-semibold">Paymug version</p>
              <Line size="3xl" width="w-24" className="mt-2" />
            </div>
            <ButtonSkeleton width="w-40" />
          </div>
        </section>
      </Page>
    );
  }
  const feature = getDashboardFeature(path.split("/").slice(2));
  if (feature) return <FeatureSkeleton feature={feature} />;
  return (
    <Page>
      <div className={dashboardCardClass}>
        <ListSkeleton />
      </div>
    </Page>
  );
}

/**
 * Loading view of the dashboard page at the current address. `bare` leaves out
 * the section menu when the surrounding layout already shows it.
 */
export function DashboardSkeleton({ bare = false }: { bare?: boolean }) {
  const path = stripSandboxPrefix(usePathname());
  return <DashboardPageSkeleton path={path} bare={bare} />;
}

/** First open of the dashboard, before the account and store are known. */
export function DashboardShellSkeleton() {
  return (
    <DashboardShell
      nav={
        <DashboardNav
          loading
          storeName=""
          stores={[]}
          activeStoreId=""
          userName=""
          environment="sandbox"
          environmentAvailability={{ sandbox: false, live: false }}
          setupProgress={0}
          affiliatesEnabled={false}
          emailCampaignsEnabled={false}
          analyticsEnabled={false}
        />
      }
      topbar={
        <DashboardTopbar
          initialNotifications={[]}
          initialHasUnread={false}
          initialUnreadCount={0}
        />
      }
    >
      <main className="relative row-start-3 min-w-0 overflow-x-clip px-4 pb-7 sm:px-8 lg:col-start-2 lg:row-start-2 lg:px-10 lg:pb-10">
        <DashboardSkeleton />
      </main>
    </DashboardShell>
  );
}
