export interface CountryRule {
  mode: "except" | "only";
  countries: string[];
}

export interface PaymentMethodOption {
  id: string;
  name: string;
  /** Set up for sandbox or live. */
  configured: boolean;
}
