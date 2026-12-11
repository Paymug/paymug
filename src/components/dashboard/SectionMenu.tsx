"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  Settings02Icon,
} from "@hugeicons/core-free-icons";
import type {
  SectionMenuGroup,
  SectionMenuItem,
  SectionMenuProps,
} from "./SectionLayout.types";

const rowClass =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm no-underline transition";

function itemIcon(item: SectionMenuItem) {
  if (item.icon) return <HugeiconsIcon icon={item.icon} size={17} aria-hidden />;
  return (
    <HugeiconsIcon
      icon={CheckmarkCircle02Icon}
      size={17}
      className={`shrink-0 ${item.complete ? "text-[#178f55]" : "text-[#c4c4d0]"}`}
      aria-label={item.complete ? "Completed" : "Not completed"}
      role="img"
    />
  );
}

function MenuGroup({
  group,
  pathname,
}: {
  group: SectionMenuGroup;
  pathname: string;
}) {
  const active = group.items.some((item) => item.href === pathname);
  const [open, setOpen] = useState(active);
  const isOpen = open || active;
  const panelId = `section-menu-${group.id}`;

  return (
    <li>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setOpen(!isOpen)}
        className={`${rowClass} cursor-pointer text-left text-[#74748f] hover:text-[#333]`}
      >
        <HugeiconsIcon icon={group.icon} size={17} aria-hidden />
        <span>{group.label}</span>
        <HugeiconsIcon
          icon={isOpen ? ArrowUp01Icon : ArrowDown01Icon}
          size={13}
          className="ml-auto"
          aria-hidden
          strokeWidth={2}
        />
      </button>
      {isOpen && (
        <ul
          id={panelId}
          // Vertical line joins the bullets, as in the left menu.
          className="relative mt-1 grid before:absolute before:bottom-4 before:left-5 before:top-4 before:w-px before:bg-[#e8e8ee]"
        >
          {group.items.map((item) => (
            <GroupLink key={item.href} item={item} pathname={pathname} />
          ))}
        </ul>
      )}
    </li>
  );
}

function GroupLink({
  item,
  pathname,
}: {
  item: SectionMenuItem;
  pathname: string;
}) {
  const current = pathname === item.href;
  return (
    <li>
      <Link
        href={item.href}
        aria-current={current ? "page" : undefined}
        className={`relative flex min-h-9 items-center gap-2 rounded-lg py-2 pl-[39px] pr-3 text-sm no-underline transition before:absolute before:left-[17.5px] before:h-1.5 before:w-1.5 before:rounded-full ${
          current
            ? "bg-[#f7f7f8] font-semibold text-[#333] before:bg-accent"
            : "text-[#74748f] before:bg-[#e8e8ee] hover:bg-[#f7f7f8] hover:text-[#333]"
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {item.complete === false && item.progress ? (
          <span
            className={`shrink-0 text-xs font-medium tabular-nums ${
              item.progress.done > 0 ? "text-[#b7791f]" : "text-[#a3a3b5]"
            }`}
            title={`${item.progress.done} of ${item.progress.total} steps done`}
          >
            {item.progress.done}/{item.progress.total}
          </span>
        ) : (
          item.complete !== undefined && (
            <HugeiconsIcon
              icon={CheckmarkCircle02Icon}
              size={17}
              className={`shrink-0 ${
                item.complete ? "text-[#178f55]" : "text-[#c4c4d0]"
              }`}
              aria-label={item.complete ? "Completed" : "Not completed"}
              role="img"
            />
          )
        )}
      </Link>
    </li>
  );
}

function MenuLink({
  item,
  pathname,
}: {
  item: SectionMenuItem;
  pathname: string;
}) {
  const current = pathname === item.href;
  return (
    <li>
      <Link
        href={item.href}
        aria-current={current ? "page" : undefined}
        className={`${rowClass} ${
          current
            ? "bg-[#f7f7f8] font-semibold text-[#333]"
            : "text-[#74748f] hover:text-[#333]"
        }`}
      >
        {itemIcon(item)}
        {item.label}
      </Link>
    </li>
  );
}

export function SectionMenu({
  label,
  generalHref,
  currencyHref,
  items = [],
  groups = [],
}: SectionMenuProps) {
  const pathname = usePathname();
  const links: SectionMenuItem[] = [
    ...(generalHref
      ? [{ href: generalHref, label: "General", icon: Settings02Icon }]
      : []),
    ...(currencyHref
      ? [{ href: currencyHref, label: "Currency", icon: Coins01Icon }]
      : []),
  ];

  return (
    <nav
      aria-label={label}
      // Above the content on small screens, to its right on wide ones.
      className="order-first w-full shrink-0 pt-4 lg:sticky lg:top-20 lg:order-none lg:w-48 lg:self-start lg:pt-8"
    >
      <ul className="space-y-1">
        {links.map((item) => (
          <MenuLink key={item.href} item={item} pathname={pathname} />
        ))}
        {items.map((item) => (
          <MenuLink key={item.href} item={item} pathname={pathname} />
        ))}
        {groups.map((group) => (
          <MenuGroup key={group.id} group={group} pathname={pathname} />
        ))}
      </ul>
    </nav>
  );
}
