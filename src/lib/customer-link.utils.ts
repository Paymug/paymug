/** Short id for a customer URL, derived from the email so the address stays out of it. */
export function getCustomerId(email: string): string {
  let high = 0xdeadbeef;
  let low = 0x41c6ce57;
  for (const char of email.trim().toLowerCase()) {
    const code = char.codePointAt(0) ?? 0;
    high = Math.imul(high ^ code, 2654435761);
    low = Math.imul(low ^ code, 1597334677);
  }
  return [high, low]
    .map((part) => (part >>> 0).toString(16).padStart(8, "0"))
    .join("");
}

export function getCustomerPath(email: string): string {
  return `/dashboard/customers/${getCustomerId(email)}`;
}
