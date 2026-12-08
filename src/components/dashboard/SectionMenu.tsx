"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  Coins01Icon,
  Settings02Icon,
} from "@hugeicons/core-free-icons";
import type { SectionMenuProps } from "./SectionLayout.types";

export function SectionMenu({
  label,
  generalHref,
  currencyHref,
  items,
}: SectionMenuProps) {
  const pathname = usePathname();
  const link = (href: string, text: string, icon: React.ReactNode) => (
    <li key={href}>
      <Link
        href={href}
        aria-current={pathname === href ? "page" : undefined}
        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm no-underline transition ${
          pathname === href
            ? "bg-[#f7f7f8] font-semibold text-[#333]"
            : "text-[#74748f] hover:text-[#333]"
        }`}
      >
        {icon}
        {text}
      </Link>
    </li>
  );

  return (
    <nav
      aria-label={label}
      // Above the content on small screens, to its right on wide ones.
      className="order-first w-full shrink-0 pt-4 lg:sticky lg:top-20 lg:order-none lg:w-48 lg:self-start lg:pt-8"
    >
      <ul className="space-y-1">
        {link(
          generalHref,
          "General",
          <HugeiconsIcon icon={Settings02Icon} size={17} aria-hidden />,
        )}
        {currencyHref &&
          link(
            currencyHref,
            "Currency",
            <HugeiconsIcon icon={Coins01Icon} size={17} aria-hidden />,
          )}
      </ul>
      <hr className="my-3 border-[#e8e8ee]" />
      <ul className="space-y-1">
        {items.map((item) =>
          link(
            item.href,
            item.label,
            <HugeiconsIcon
              icon={CheckmarkCircle02Icon}
              size={17}
              className={`shrink-0 ${
                item.complete ? "text-[#178f55]" : "text-[#c4c4d0]"
              }`}
              aria-label={item.complete ? "Completed" : "Not completed"}
              role="img"
            />,
          ),
        )}
      </ul>
    </nav>
  );
}
