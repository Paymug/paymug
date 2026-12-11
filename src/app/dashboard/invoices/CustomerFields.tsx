import { Input, Select } from "@/components/ui";
import type { InvoiceCustomerOption } from "./invoices.types";

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** Pick a past buyer, or type a new email in the search box. */
export function CustomerFields({
  customers,
  email,
  name,
  onChange,
}: {
  customers: InvoiceCustomerOption[];
  email: string;
  name: string;
  onChange(email: string, name: string): void;
}) {
  const options = [
    { value: "", label: "No customer yet" },
    ...customers.map((item) => ({
      value: item.email,
      label: item.name ? `${item.name} (${item.email})` : item.email,
    })),
  ];
  if (email && !customers.some((item) => item.email === email)) {
    options.push({ value: email, label: email });
  }

  return (
    <div className="space-y-3">
      <Select
        label="Customer"
        searchable
        searchPlaceholder="Search or type a new email…"
        menuClassName="w-full max-w-full"
        value={email}
        options={options}
        createOption={(query) => {
          const value = query.trim().toLowerCase();
          return isEmail(value)
            ? { value, label: `Use ${value}` }
            : undefined;
        }}
        onValueChange={(next) => {
          const known = customers.find((item) => item.email === next);
          onChange(next, known?.name ?? "");
        }}
      />
      {email && (
        <Input
          label="Customer name"
          name="customerName"
          value={name}
          onChange={(event) => onChange(email, event.target.value)}
        />
      )}
    </div>
  );
}
