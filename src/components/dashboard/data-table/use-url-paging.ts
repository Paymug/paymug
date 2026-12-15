"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import type { ServerPaging } from "./data-table.types";

/** Paging for server pages: the page number lives in `?page=`. */
export function useUrlPaging(page: number): ServerPaging {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, startTransition] = useTransition();

  return {
    page,
    loading,
    load(next, resized) {
      const params = new URLSearchParams(searchParams);
      if (next > 0) params.set("page", String(next + 1));
      else params.delete("page");
      const query = params.toString();
      startTransition(() => {
        router.push(query ? `${pathname}?${query}` : pathname, {
          scroll: false,
        });
        // Remembered pages were cut with the old page size.
        if (resized) router.refresh();
      });
    },
  };
}
