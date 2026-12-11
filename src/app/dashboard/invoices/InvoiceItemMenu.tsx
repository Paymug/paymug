import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { formatMoney } from "@/lib/format";
import type { InvoiceItem } from "@/lib/invoices.types";

const rowClass =
  "-mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm transition hover:bg-[#f7f7f8]";

export function InvoiceItemMenu({
  items,
  currency,
  onOpen,
  onAdd,
}: {
  items: InvoiceItem[];
  currency: string;
  onOpen(index: number): void;
  onAdd(): void;
}) {
  return (
    <div>
      <h2 className="mb-1 text-sm font-medium">Products</h2>
      {items.map((item, index) => (
        <button
          key={index}
          type="button"
          className={rowClass}
          onClick={() => onOpen(index)}
        >
          <span className="min-w-0 flex-1 truncate">
            {item.description} × {item.quantity}
          </span>
          <span className="tabular-nums">
            {formatMoney(item.amount ?? 0, currency)}
          </span>
          <HugeiconsIcon icon={ArrowRight01Icon} size={14} aria-hidden />
        </button>
      ))}
      <button type="button" className={rowClass} onClick={onAdd}>
        <HugeiconsIcon icon={Add01Icon} size={14} aria-hidden />
        Add product
      </button>
    </div>
  );
}
