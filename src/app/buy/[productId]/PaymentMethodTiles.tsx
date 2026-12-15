import { PaymentMethodLogo } from "./PaymentMethodLabel";
import type { PaymentMethodTilesProps } from "./CheckoutClient.types";

/** One tile per payment method; the buyer picks one to see how to pay. */
export function PaymentMethodTiles({
  methods,
  selected,
  onSelect,
}: PaymentMethodTilesProps) {
  // Labels need more room the more tiles share the line.
  const label =
    methods.length >= 4
      ? "hidden @min-[23rem]:inline"
      : methods.length === 3
        ? "hidden @min-[17rem]:inline"
        : "inline";
  return (
    <div className="@container">
      <div
        role="group"
        aria-label="Payment method"
        className="grid gap-2"
        // One line for up to four; more wrap to the next.
        style={{
          gridTemplateColumns: `repeat(${Math.min(methods.length, 4)}, minmax(0, 1fr))`,
        }}
      >
        {methods.map((method) => (
          <button
            key={method.id}
            type="button"
            aria-pressed={method.id === selected}
            aria-label={method.name}
            title={method.name}
            onClick={() => onSelect(method.id)}
            className={`flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border p-2 text-xs font-medium transition ${
              method.id === selected
                ? "border-accent bg-white ring-2 ring-accent/40"
                : "border-[#d6d6de] bg-white hover:bg-[#f7f7f8]"
            }`}
          >
            <PaymentMethodLogo
              id={method.id}
              size={20}
              transfer={method.transfer}
            />
            {/* A narrow row keeps only the icons. */}
            <span className={label}>
              {method.name === "Bank transfer" ? "Bank" : method.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
