import type { SectionHeaderProps } from "./SectionLayout.types";

export function SectionHeader({
  eyebrow,
  title,
  description,
}: SectionHeaderProps) {
  return (
    <section className="py-8">
      <p className="text-sm font-semibold uppercase tracking-wider text-accent-hover">
        {eyebrow}
      </p>
      <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#333]">
        {title}
      </h2>
      <p className="mt-3 text-base leading-relaxed text-[#74748f]">
        {description}
      </p>
    </section>
  );
}
