import { SectionMenu } from "./SectionMenu";
import type { SectionLayoutProps } from "./SectionLayout.types";

/** Page content with a menu of its sections on the right. */
export function SectionLayout({ children, ...menu }: SectionLayoutProps) {
  return (
    // Menu sits on the right edge of the page, in line with the add button.
    <div className="flex w-full flex-col gap-2 pb-12 lg:flex-row lg:gap-10">
      <div className="w-full min-w-0 lg:flex-1">
        <div className="mx-auto w-full max-w-xl">{children}</div>
      </div>
      <SectionMenu {...menu} />
    </div>
  );
}
