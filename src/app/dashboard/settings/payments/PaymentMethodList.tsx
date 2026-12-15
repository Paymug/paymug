import Link from "next/link";
import { PaymentMethodLogo } from "@/app/buy/[productId]/PaymentMethodLabel";
import { buttonBaseClass, buttonVariantClasses } from "@/components/ui.styles";
import type { PaymentMethodListProps } from "./page.types";

export function PaymentMethodList({
  methods,
  enabled,
  saving,
  onChange,
}: PaymentMethodListProps) {
  return (
    <ul className="divide-y divide-[#f0f0f4] rounded-xl border border-border bg-white">
      {methods.map((method) => {
        const checked = enabled.includes(method.id);
        return (
          <li key={method.id} className="flex items-center gap-3 px-4 py-3">
            <label className="flex min-w-0 flex-1 items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-accent"
                checked={checked}
                // The last one stays on; unfinished ones cannot be turned on.
                disabled={
                  saving ||
                  (checked ? enabled.length === 1 : !method.configured)
                }
                onChange={() =>
                  onChange(
                    checked
                      ? enabled.filter((id) => id !== method.id)
                      : [...enabled, method.id]
                  )
                }
              />
              <PaymentMethodLogo id={method.id} size={20} />
              <span className="font-medium text-[#333]">{method.name}</span>
              {!method.configured && (
                <span className="text-xs text-muted">Not set up</span>
              )}
            </label>
            {checked &&
              enabled.length > 1 &&
              (method.id === enabled[0] ? (
                <span className="rounded-md bg-[#f7f7f8] px-2 py-1 text-xs font-medium text-muted">
                  Default
                </span>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  // The first saved method is the default.
                  onClick={() =>
                    onChange([
                      method.id,
                      ...enabled.filter((id) => id !== method.id),
                    ])
                  }
                  className="cursor-pointer text-xs font-medium text-accent-dark hover:underline"
                >
                  Make default
                </button>
              ))}
            <Link
              href={`/dashboard/settings/payments/${method.id}`}
              className={`${buttonBaseClass} ${buttonVariantClasses.outline}`}
            >
              {method.configured ? "Configure" : "Set up"}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
