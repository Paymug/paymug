"use client";

import { useCallback, useState } from "react";

// Lists fetched in the browser, kept while the tab is open so coming back to a
// page shows them at once. Only written from the browser.
const memory = new Map<string, unknown>();

export function isRemembered(key: string) {
  return memory.has(key);
}

export function recall<T>(key: string) {
  return memory.get(key) as T | undefined;
}

export function remember(key: string, value: unknown) {
  memory.set(key, value);
}

export function forgetAll() {
  memory.clear();
}

/** `useState` that starts from what this page showed last time. */
export function useRemembered<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() =>
    memory.has(key) ? (memory.get(key) as T) : fallback,
  );
  const set = useCallback(
    (next: T | ((current: T) => T)) => {
      setValue((current) => {
        const result =
          typeof next === "function"
            ? (next as (current: T) => T)(current)
            : next;
        memory.set(key, result);
        return result;
      });
    },
    [key],
  );
  return [value, set] as const;
}
