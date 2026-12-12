import type { ReactNode } from "react";
import { ForgetOnSave } from "@/components/ForgetOnSave";
import { StoreTestModeRibbon } from "@/components/StoreTestModeRibbon";
import { getRequestMode } from "@/lib/request-mode";
import { CustomerModeProvider } from "./CustomerModeContext";

export default async function CustomerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const mode = await getRequestMode();
  return (
    <CustomerModeProvider mode={mode}>
      {mode === "sandbox" && <StoreTestModeRibbon />}
      <ForgetOnSave />
      {children}
    </CustomerModeProvider>
  );
}
