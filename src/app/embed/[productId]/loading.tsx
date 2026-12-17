"use client";

import { useSearchParams } from "next/navigation";
import { Line, Skeleton } from "@/components/Skeleton";
import { cardClass } from "@/components/ui.styles";

/** The payment box: its labels are fixed, only the values load. */
function PaymentSkeleton() {
  return (
    <div className={`${cardClass} overflow-hidden`}>
      <div className="space-y-5 p-6">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-foreground">Email</p>
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
        <div className="space-y-3">
          <p className="text-sm font-medium text-foreground">Order summary</p>
          <div className="flex items-center justify-between">
            <Line width="w-28" />
            <Line width="w-12" />
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3">
            <p className="text-sm font-medium text-foreground">Total</p>
            <Line width="w-14" />
          </div>
        </div>
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
    </div>
  );
}

/** Product image and description, shown only when the box asks for them. */
function ContentSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="mb-3 aspect-video w-full rounded-xl" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-11/12" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}

/** Shown inside the box while the checkout loads. */
export default function Loading() {
  const side = useSearchParams().get("content");
  if (side !== "left" && side !== "right") return <PaymentSkeleton />;
  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-center">
      <div
        className={`min-w-0 md:max-w-[600px] md:flex-1 ${side === "left" ? "md:order-1" : "md:order-2"}`}
      >
        <ContentSkeleton />
      </div>
      <div
        className={`w-full md:w-86 md:shrink-0 ${side === "left" ? "md:order-2" : "md:order-1"}`}
      >
        <PaymentSkeleton />
      </div>
    </div>
  );
}
