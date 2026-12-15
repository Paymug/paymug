import { HugeiconsIcon } from "@hugeicons/react";
import { BankIcon, CreditCardIcon } from "@hugeicons/core-free-icons";

/** Each company's own colour icon, saved in /public. */
const logoImages: Record<string, string> = {
  paypal: "/payment-logo-paypal.png",
  sepay: "/payment-logo-sepay.png",
  stripe: "/payment-logo-stripe.png",
  vezmo: "/payment-logo-vezmo.png",
  whop: "/payment-logo-whop.png",
  wise: "/payment-logo-wise.png",
};

/** The method's logo, or a bank or card icon for one without. */
export function PaymentMethodLogo({
  id,
  size,
  transfer = false,
}: {
  id: string;
  size: number;
  transfer?: boolean;
}) {
  const image = logoImages[id];
  if (image) {
    return (
      <img
        src={image}
        alt=""
        width={size}
        height={size}
        className="rounded-md object-contain"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <HugeiconsIcon
      // ApiPay is a bank transfer service; buyers only know the bank.
      icon={transfer || id === "apipay" ? BankIcon : CreditCardIcon}
      size={size}
      aria-hidden
    />
  );
}

/** "via Bank Transfer" reads better than "with Bank transfer". */
export function paymentMethodPhrase(name: string) {
  return name === "Bank transfer" ? "via Bank Transfer" : `with ${name}`;
}
