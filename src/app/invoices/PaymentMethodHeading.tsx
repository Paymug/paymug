import type { CustomSelectOption } from "@/components/CustomSelect.types";
import { Select } from "@/components/ui";

/** "Payment: name", which opens the other methods when there are any. */
export function PaymentMethodHeading({
  value,
  name,
  options,
  onSelect,
}: {
  value: string;
  name: string;
  options: CustomSelectOption[];
  onSelect(id: string): void;
}) {
  if (options.length < 2) {
    return <h2 className="font-semibold">Payment: {name}</h2>;
  }
  return (
    <Select
      variant="plain"
      ariaLabel="Payment method"
      triggerPrefix="Payment: "
      triggerClassName="font-semibold"
      value={value}
      options={options}
      onValueChange={onSelect}
    />
  );
}
