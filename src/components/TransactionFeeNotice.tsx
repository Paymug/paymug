import { storeMayAddFee } from "@/lib/payment-fees";
import type { TransactionFeeNoticeProps } from "./TransactionFeeNotice.types";

/** Stays at the bottom of the screen on stores that charge a fee. */
export async function TransactionFeeNotice({
  store,
  products,
}: TransactionFeeNoticeProps) {
  if (!(await storeMayAddFee(store, products))) return null;
  return (
    <p className="sticky bottom-0 z-10 border-t border-border bg-white/90 px-4 py-2 text-center text-xs text-muted backdrop-blur-md">
      A transaction fee may be added at checkout.
    </p>
  );
}
