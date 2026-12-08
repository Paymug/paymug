"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PayPalMode } from "@/lib/types";

const CustomerModeContext = createContext<PayPalMode>("live");

export function CustomerModeProvider({
  mode,
  children,
}: {
  mode: PayPalMode;
  children: ReactNode;
}) {
  return (
    <CustomerModeContext.Provider value={mode}>
      {children}
    </CustomerModeContext.Provider>
  );
}

/** Whether the buyer pages being shown are the sandbox or the live ones. */
export function useCustomerMode(): PayPalMode {
  return useContext(CustomerModeContext);
}
