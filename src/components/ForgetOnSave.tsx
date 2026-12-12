"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { forgetAll } from "@/lib/page-memory";

// Writes that do not change what any page shows.
const ignored = [
  "/api/analytics/",
  "/api/abandonment",
  "/api/notifications",
  "/api/table-preferences",
];

function changesData(input: RequestInfo | URL, init?: RequestInit) {
  const request = input instanceof Request ? input : undefined;
  const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") return false;
  const url = new URL(request?.url ?? String(input), window.location.href);
  return (
    url.origin === window.location.origin &&
    url.pathname.includes("/api/") &&
    !ignored.some((path) => url.pathname.includes(path))
  );
}

/**
 * Visited pages are remembered, so after anything is saved they are all
 * forgotten and the current one is reloaded in place.
 */
export function ForgetOnSave() {
  const router = useRouter();

  useEffect(() => {
    const originalFetch = window.fetch;
    let timer: ReturnType<typeof setTimeout> | undefined;
    window.fetch = async (input, init) => {
      const response = await originalFetch.call(window, input, init);
      if (response.ok && changesData(input, init)) {
        forgetAll();
        clearTimeout(timer);
        timer = setTimeout(() => router.refresh(), 300);
      }
      return response;
    };
    return () => {
      window.fetch = originalFetch;
      clearTimeout(timer);
    };
  }, [router]);

  return null;
}
