/** Grey placeholder for a value that is still loading. */
export function Skeleton({ className = "h-4 w-24" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`block max-w-full animate-pulse rounded-md bg-[#f0f0f4] ${className}`}
    />
  );
}

// Box heights match the line heights of the text sizes they stand in for.
const lines = {
  xs: ["h-4", "h-2.5"],
  sm: ["h-5", "h-3"],
  base: ["h-6", "h-3.5"],
  lg: ["h-7", "h-4"],
  xl: ["h-7", "h-[18px]"],
  "2xl": ["h-8", "h-5"],
  "3xl": ["h-9", "h-6"],
} as const;

/** A line of loading text that takes exactly as much room as the real one. */
export function Line({
  size = "sm",
  width = "w-24",
  className = "",
}: {
  size?: keyof typeof lines;
  width?: string;
  className?: string;
}) {
  const [box, bar] = lines[size];
  return (
    <span className={`flex max-w-full items-center ${box} ${className}`}>
      <Skeleton className={`${bar} ${width}`} />
    </span>
  );
}

/** Stat cards: the labels are fixed, only the numbers load. */
export function StatsSkeleton({
  labels,
  className = "mt-6 sm:grid-cols-3",
}: {
  labels: string[];
  className?: string;
}) {
  return (
    <div className={`grid grid-cols-1 gap-4 ${className}`}>
      {labels.map((label) => (
        <div
          key={label}
          className="rounded-xl border border-[#e8e8ee] bg-white px-5 py-4"
        >
          <Line size="2xl" width="w-16" />
          <p className="mt-1 text-xs text-[#85859d]">{label}</p>
        </div>
      ))}
    </div>
  );
}

/** A form field: the label is fixed, only the value loads. */
export function FieldSkeleton({
  label,
  hint,
  className = "",
}: {
  label: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="mb-1.5 block text-sm font-medium text-[#27272f]">{label}</p>
      <Skeleton className="h-[42px] w-full rounded-xl" />
      {hint && <p className="mt-1.5 text-xs leading-5 text-[#85859d]">{hint}</p>}
    </div>
  );
}

/** A pill button whose label is not known yet. */
export function ButtonSkeleton({ width = "w-28" }: { width?: string }) {
  return <Skeleton className={`h-[37.5px] rounded-full ${width}`} />;
}

/** Rows of a simple list, such as settings entries or webhooks. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#e8e8ee]" aria-busy="true">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center justify-between gap-4 p-4">
          <div>
            <Line width="w-40" />
            <Line size="xs" width="w-64" className="mt-1" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}
