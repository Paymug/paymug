"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon } from "@hugeicons/core-free-icons";
import type { TableSearchProps } from "./TableSearch.types";

export function TableSearch({ value, onChange, placeholder }: TableSearchProps) {
  return (
    <label className="relative flex min-w-56 flex-1 items-center">
      <HugeiconsIcon
        icon={Search01Icon}
        size={18}
        className="pointer-events-none absolute left-0 text-[#9191aa]"
        aria-hidden
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full border-0 bg-transparent py-2 pl-8 text-sm text-[#27272f] outline-none placeholder:text-[#9191aa]"
      />
    </label>
  );
}
