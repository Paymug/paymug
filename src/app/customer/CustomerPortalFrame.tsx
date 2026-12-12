"use client";

import { useEffect } from "react";
import { Skeleton } from "@/components/Skeleton";
import { CustomerPortalNav } from "./CustomerPortalNav";
import type { CustomerPortalFrameProps } from "./CustomerPortalFrame.types";

type FrameAccount = Pick<
  CustomerPortalFrameProps,
  "customer" | "affiliateEnabled" | "branding"
>;

// Kept in the browser only (effects never run on the server), so loading views
// can show the signed-in customer and store branding straight away.
let lastAccount: FrameAccount | undefined;

/** Frame for a loading view: the last shown account, or placeholders. */
export function CustomerLoadingFrame({
  title,
  affiliateEnabled,
  children,
}: {
  title: string;
  affiliateEnabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <FrameShell
      title={title}
      {...(lastAccount ?? { affiliateEnabled })}
    >
      {children}
    </FrameShell>
  );
}

export function CustomerPortalFrame(props: CustomerPortalFrameProps) {
  const { customer, affiliateEnabled = false, branding } = props;
  useEffect(() => {
    lastAccount = { customer, affiliateEnabled, branding };
  }, [customer, affiliateEnabled, branding]);
  return <FrameShell {...props} />;
}

function FrameShell({
  customer,
  title,
  affiliateEnabled = false,
  branding,
  children,
}: Omit<CustomerPortalFrameProps, "customer"> &
  Partial<Pick<CustomerPortalFrameProps, "customer">>) {
  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] overflow-x-clip bg-white text-[#333] [--background:#fff] [--border:#e8e8ee] [--card:#fff] [--foreground:#27272f] [--muted:#85859d] lg:grid-cols-[15rem_minmax(0,1fr)] lg:grid-rows-[5.5rem_minmax(0,1fr)]">
      <CustomerPortalNav
        customer={customer}
        affiliateEnabled={affiliateEnabled}
        branding={branding}
      />
      <header className="hidden min-w-0 items-center justify-between gap-4 px-10 lg:col-start-2 lg:row-start-1 lg:flex">
        <h1 className="text-2xl font-medium tracking-[-0.035em]">{title}</h1>
        <div className="rounded-full border border-[#e8e8ee] bg-white px-3.5 py-2 text-xs font-medium text-[#696978]">
          {customer ? customer.email : <Skeleton className="h-4 w-36" />}
        </div>
      </header>
      <main className="row-start-2 min-w-0 overflow-x-clip px-4 pb-12 sm:px-8 lg:col-start-2 lg:row-start-2 lg:px-10">
        {children}
      </main>
    </div>
  );
}
