"use client";

import { useEffect } from "react";
import { successPagePath } from "./embed-bridge.utils";
import { fetchOrderStatus } from "./payment-tab.utils";
import type { PaymentWaitingProps } from "./PaymentWaiting.types";
import { Spinner } from "./ui";

/** Shown while the buyer pays in another tab. Moves on once the order settles. */
export function PaymentWaiting({ orderId, onCancel }: PaymentWaitingProps) {
  useEffect(() => {
    let active = true;
    let timer: number;
    async function check() {
      const status = await fetchOrderStatus(orderId).catch(() => undefined);
      if (!active) return;
      if (status && status !== "pending") {
        window.location.assign(successPagePath(orderId));
        return;
      }
      timer = window.setTimeout(check, 3000);
    }
    timer = window.setTimeout(check, 3000);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [orderId]);

  return (
    <div className="space-y-2 rounded-lg bg-[#f7f7f8] px-3 py-3 text-center text-sm">
      <p className="flex items-center justify-center gap-2" role="status">
        <Spinner className="h-4 w-4" />
        Finish paying in the new tab.
      </p>
      <button
        type="button"
        onClick={onCancel}
        className="cursor-pointer text-xs font-medium text-accent-dark hover:underline"
      >
        Pay another way
      </button>
    </div>
  );
}
