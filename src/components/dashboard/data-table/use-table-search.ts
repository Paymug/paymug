"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  matchesSearch,
  type SearchFields,
} from "@/app/dashboard/table-search.utils";

/**
 * Search for server pages: the rows on screen are filtered while typing, then
 * `?q=` makes the server search every record and page the matches.
 */
export function useTableSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const applied = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(applied);
  const [loading, startTransition] = useTransition();
  const sent = useRef(applied);
  const typed = query.trim();

  // The address changed some other way, such as going back.
  useEffect(() => {
    if (applied === sent.current) return;
    sent.current = applied;
    setQuery(applied);
  }, [applied]);

  useEffect(() => {
    if (typed === applied) return;
    const timer = setTimeout(() => {
      sent.current = typed;
      const params = new URLSearchParams(searchParams);
      if (typed) params.set("q", typed);
      else params.delete("q");
      // Matches start on the first page.
      params.delete("page");
      const next = params.toString();
      startTransition(() => {
        router.replace(next ? `${pathname}?${next}` : pathname, {
          scroll: false,
        });
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [typed, applied, pathname, router, searchParams]);

  return {
    query,
    setQuery,
    /** True until the server has answered for what is typed. */
    pending: typed !== applied || loading,
    filter<Row>(rows: Row[], fields: (row: Row) => SearchFields) {
      return typed === applied
        ? rows
        : rows.filter((row) => matchesSearch(typed, fields(row)));
    },
  };
}
