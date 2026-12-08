import type { ReactNode } from "react";

export interface SectionMenuItem {
  href: string;
  label: string;
  complete: boolean;
}

export interface SectionLayoutProps {
  /** Accessible name of the menu. */
  label: string;
  /** Address of the General page. */
  generalHref: string;
  /** Address of the Currency page, shown under General when given. */
  currencyHref?: string;
  items: SectionMenuItem[];
  children: ReactNode;
}

export type SectionMenuProps = Omit<SectionLayoutProps, "children">;

export interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
}
