import { SectionMenu } from "./SectionMenu";
import type { SectionLayoutProps } from "./SectionLayout.types";

/** Page content with a menu of its sections on the right. */
export function SectionLayout({ children, ...menu }: SectionLayoutProps) {
  return (
    <div className="mx-auto flex w-full max-w-[52rem] flex-col gap-2 pb-12 lg:flex-row lg:justify-center lg:gap-10">
      <div className="w-full min-w-0 max-w-xl">{children}</div>
      <SectionMenu {...menu} />
    </div>
  );
}
