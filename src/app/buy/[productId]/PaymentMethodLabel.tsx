import { HugeiconsIcon } from "@hugeicons/react";
import { PaypalIcon, StripeIcon, WiseIcon } from "@hugeicons/core-free-icons";

export const paymentLogos: Record<string, typeof PaypalIcon> = {
  paypal: PaypalIcon,
  stripe: StripeIcon,
  wise: WiseIcon,
};

/** "via Bank Transfer" reads better than "with Bank transfer". */
export function paymentMethodPhrase(name: string) {
  return name === "Bank transfer" ? "via Bank Transfer" : `with ${name}`;
}

/** "Pay with <logo or name> (+fee)" for one of several payment methods. */
export function PaymentMethodLabel({
  id,
  name,
  verb = "Pay",
  fee,
  total,
}: {
  id: string;
  name: string;
  verb?: "Pay" | "Subscribe";
  /** Already formatted; left out when there is no extra charge. */
  fee?: string;
  /** Set when the method charges a converted amount. */
  total?: string;
}) {
  const logo = paymentLogos[id];
  // One run of text, so a narrow button wraps like a sentence.
  return (
    <span className="text-center">
      {logo ? (
        <>
          {verb} with{" "}
          <span role="img" aria-label={name} title={name} className="inline-block align-middle">
            <HugeiconsIcon icon={logo} size={22} />
          </span>
        </>
      ) : (
        // Kept whole: a narrow button moves the amount down instead.
        <span className="whitespace-nowrap">
          {verb} {paymentMethodPhrase(name)}
        </span>
      )}
      {total && <span className="whitespace-nowrap"> · {total}</span>}
      {fee && (
        <span className="whitespace-nowrap font-normal text-muted"> (+{fee})</span>
      )}
    </span>
  );
}
