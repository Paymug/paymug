import { useEffect, useSyncExternalStore, useTransition } from "react";

// The pickers that reload the checkout page sit apart from the pay buttons.
let pending = 0;
const listeners = new Set<() => void>();

function change(by: number) {
  pending += by;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Wrap a page change in this so paying waits for the new prices. */
export function useCheckoutNavigation() {
  const [isPending, startTransition] = useTransition();
  useEffect(() => {
    if (!isPending) return;
    change(1);
    return () => change(-1);
  }, [isPending]);
  return startTransition;
}

/** True until the page shows what the buyer just picked. */
export function useCheckoutUpdating() {
  return useSyncExternalStore(
    subscribe,
    () => pending > 0,
    () => false,
  );
}
