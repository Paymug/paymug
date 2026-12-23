import type { ReactNode } from "react";

export interface DashboardModalProps {
  title: string;
  /** Shown in the header, left of the close button. */
  headerAction?: ReactNode;
  children: ReactNode;
  onClose(): void;
}
