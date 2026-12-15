"use client";

import type { CardFormProps } from "./card-form.types";
import { VezmoCardForm } from "./VezmoCardForm";
import { WhopCardForm } from "./WhopCardForm";

/** The pop-up for providers whose card form opens on this site. */
export function CardForm({ form, ...props }: CardFormProps) {
  return form.kind === "vezmo" ? (
    <VezmoCardForm form={form} {...props} />
  ) : (
    <WhopCardForm form={form} {...props} />
  );
}
