import type { ReactNode } from "react";
import type { IconSvgElement } from "@hugeicons/react";

export interface SectionMenuItem {
  href: string;
  label: string;
  /** Shows a completed or not-completed tick. Ignored when `icon` is given. */
  complete?: boolean;
  /** Steps done out of all, shown at the end while not complete. */
  progress?: { done: number; total: number };
  /** Icon shown before the label, in place of the tick. */
  icon?: IconSvgElement;
}

/** A menu entry that opens and closes a list of pages. */
export interface SectionMenuGroup {
  id: string;
  label: string;
  icon: IconSvgElement;
  items: SectionMenuItem[];
}

export interface SectionLayoutProps {
  /** Accessible name of the menu. */
  label: string;
  /** Address of the General page, shown first when given. */
  generalHref?: string;
  /** Address of the Currency page, shown under General when given. */
  currencyHref?: string;
  items?: SectionMenuItem[];
  /** Toggle entries listing their own pages, shown after the plain links. */
  groups?: SectionMenuGroup[];
  children: ReactNode;
}

export type SectionMenuProps = Omit<SectionLayoutProps, "children">;

export interface SectionHeaderProps {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
}
