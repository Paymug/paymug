import type { ReactNode } from "react";

export interface CustomSelectOption {
  value: string;
  label: string;
  /** Shown before the label. */
  icon?: ReactNode;
  disabled?: boolean;
}

export interface CustomSelectProps {
  id?: string;
  name?: string;
  label?: string;
  error?: string;
  value: string;
  options: CustomSelectOption[];
  onValueChange(value: string): void;
  ariaLabel?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  menuFooter?: ReactNode;
  /** Shown before the selected label on the button only. */
  triggerPrefix?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Offers an extra option made from the search text. */
  createOption?(query: string): CustomSelectOption | undefined;
  onOpenChange?(open: boolean): void;
  variant?: "field" | "plain";
}
