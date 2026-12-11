import type { CustomSelectOption } from "@/components/CustomSelect.types";
import { PaymentMethodHeading } from "@/app/invoices/PaymentMethodHeading";
import { formatMoney } from "@/lib/format";
import type { PayableInvoiceMethod } from "@/lib/invoice-payments.types";

/** The payment part of the invoice. Only the method can be changed here. */
export function InvoicePaymentPreview({
  method,
  hasCustomer,
  options,
  onSelect,
}: {
  method?: PayableInvoiceMethod;
  hasCustomer: boolean;
  options: CustomSelectOption[];
  onSelect(id: string): void;
}) {
  if (!method) {
    return (
      <p className="mt-8 text-sm text-[#85859d]">
        No payment method can take this invoice yet.
      </p>
    );
  }
  const { charge } = method;
  const amount = formatMoney(charge.amount, charge.currency);
  return (
    <section className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-[#e8e8ee] pt-5 text-sm">
      <div className="min-w-0 flex-1 space-y-3">
        <PaymentMethodHeading
          value={method.id}
          name={method.name}
          options={options}
          onSelect={onSelect}
        />
        {method.details && (
          <dl className="space-y-1">
            {[
              ["Amount", amount],
              ...method.details,
              ["Payment reference", "Shown after saving with a customer"],
            ].map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="text-[#696978]">{label}:</dt>
                <dd className="min-w-0 break-all">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div className="ml-auto space-y-2 text-right">
        {!hasCustomer && (
          <p className="text-xs text-[#85859d]">
            The Pay button needs a customer.
          </p>
        )}
        <span className="inline-block rounded-lg bg-[#ffd84d] px-4 py-2 font-semibold text-[#2a2a33]">
          Pay with {method.name}
        </span>
      </div>
    </section>
  );
}
