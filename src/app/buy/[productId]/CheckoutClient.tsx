"use client";
import { ReportIssueButton } from "@/components/ReportIssueButton";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  RefreshIcon,
  Undo02Icon,
} from "@hugeicons/core-free-icons";

import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { PayPalButtons } from "@/components/PayPalButtons";
import { PluginCardCheckout } from "@/components/PluginCardCheckout";
import { PluginCheckoutButton } from "@/components/PluginCheckoutButton";
import { StripeCheckoutButton } from "@/components/StripeCheckoutButton";
import { Button, Input } from "@/components/ui";
import { payPalButtonClass } from "@/components/ui.styles";
import {
  completeFreePurchase,
  fetchDiscountPreview,
  isValidCheckoutEmail,
  startPayPalSubscriptionCheckout,
  trackAffiliateVisit,
} from "./checkout-client.utils";
import {
  getAnalyticsVisitorId,
  identifyAnalyticsVisitor,
} from "@/components/visitor-analytics-tracker.utils";
import { formatProductPageMoney } from "./product-page.utils";
import { PaymentMethodTiles } from "./PaymentMethodTiles";
import type {
  CheckoutClientProps,
  CheckoutPricingPreview,
} from "./CheckoutClient.types";
import {
  formatCustomCheckoutAmount,
  parseCustomCheckoutAmount,
} from "@/lib/custom-product-amount";
import { ExtraSeatsPicker } from "@/components/ExtraSeatsPicker";
import { AbandonmentSurvey } from "@/components/AbandonmentSurvey";
import { DEFAULT_ABANDONMENT_QUESTION } from "@/lib/abandonment";
import { convertAmount } from "@/lib/currency.utils";
import { useCheckoutUpdating } from "@/components/checkout-updating.utils";
import { calculateFee } from "@/lib/product-pricing";
import {
  isEmbedPage,
  successPagePath,
  useEmbedOverlay,
} from "@/components/embed-bridge.utils";
import { openCheckout } from "@/components/plugin-checkout-button.utils";
import { openPaymentTab } from "@/components/payment-tab.utils";
import { PaymentWaiting } from "@/components/PaymentWaiting";

export function CheckoutClient({
  storeId,
  productId,
  productName,
  productPrice,
  extraSeatsEnabled = false,
  extraSeats = 0,
  extraSeatLabel,
  extraSeatsPrice = 0,
  seatAddOn = false,
  maxExtraSeats,
  onExtraSeatsChange,
  lockedEmail,
  initialEmail,
  initialMethod,
  defaultProductPrice,
  customAmountEnabled,
  allowNote,
  notePlaceholder,
  customAmount,
  custom,
  affiliateRef,
  initialDiscountCode,
  storeFee,
  providerFees,
  displays,
  methodOrder = [],
  paypalClientId,
  stripeEnabled,
  pluginProviders = [],
  mode,
  currency,
  isSubscription = false,
  billingSummary,
  trialDays = 0,
  priceSuffix = "",
  abandonmentEnabled = false,
  abandonmentQuestion,
  abandonmentOptions = [],
}: CheckoutClientProps) {
  const router = useRouter();
  // Set after mount so server and client render the same markup.
  const [trialDueDate, setTrialDueDate] = useState<string | null>(null);
  const hasTrial = isSubscription && trialDays > 0;
  const rank = (id: string) => {
    const index = methodOrder.indexOf(id);
    return index < 0 ? methodOrder.length : index;
  };
  const methods = [
    ...(paypalClientId ? [{ id: "paypal", name: "PayPal" }] : []),
    ...(stripeEnabled ? [{ id: "stripe", name: "Stripe" }] : []),
    ...pluginProviders,
  ].sort((a, b) => rank(a.id) - rank(b.id));
  const severalMethods = methods.length > 1;
  const [picked, setPicked] = useState<string | undefined>(initialMethod);
  const selected = methods.some((method) => method.id === picked)
    ? picked!
    : (methods[0]?.id ?? "");
  const shows = (id: string) => !severalMethods || id === selected;
  useEffect(() => {
    if (!hasTrial) {
      setTrialDueDate(null);
      return;
    }
    const due = new Date();
    due.setDate(due.getDate() + trialDays);
    setTrialDueDate(
      due.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      }),
    );
  }, [hasTrial, trialDays]);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const normalizedInitialDiscountCode = useMemo(
    () => initialDiscountCode?.trim().slice(0, 60).toUpperCase() || "",
    [initialDiscountCode],
  );
  const configurationKey = JSON.stringify(custom);
  const [email, setEmail] = useState(lockedEmail ?? initialEmail ?? "");
  const [name, setName] = useState("");
  const [noteVisible, setNoteVisible] = useState(false);
  const [note, setNote] = useState("");
  const checkoutCustom = useMemo(
    () =>
      allowNote && note.trim()
        ? { ...custom, note: note.trim().slice(0, 1000) }
        : custom,
    [allowNote, custom, note],
  );
  const appliedAmount = customAmount ?? defaultProductPrice;
  const [amount, setAmount] = useState(
    formatCustomCheckoutAmount(appliedAmount),
  );
  const [amountError, setAmountError] = useState<string | null>(null);
  const [discountVisible, setDiscountVisible] = useState(
    Boolean(normalizedInitialDiscountCode),
  );
  const [discountCode, setDiscountCode] = useState(
    normalizedInitialDiscountCode,
  );
  const [marketingOptIn, setMarketingOptIn] = useState(!seatAddOn);
  const [touched, setTouched] = useState(false);
  const [discountStatus, setDiscountStatus] = useState<
    "idle" | "checking" | "valid" | "invalid"
  >(normalizedInitialDiscountCode ? "checking" : "idle");
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [discountPeriods, setDiscountPeriods] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderCompleted, setOrderCompleted] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  // Set while a PayPal subscription is approved in another tab.
  const [paypalWaiting, setPaypalWaiting] = useState<string>();
  // Fees depend on the method, so they are worked out from this below.
  const fullPrice: CheckoutPricingPreview = {
    subtotal: productPrice,
    discountAmount: 0,
    transactionFeeAmount: 0,
    total: productPrice,
  };
  const [price, setPricing] = useState<CheckoutPricingPreview>(fullPrice);
  const net = price.subtotal - price.discountAmount;
  const feeFor = (id: string) =>
    calculateFee(net, storeFee, providerFees?.[id]);
  // The summary shows the picked method's fee.
  const shownFee = selected ? feeFor(selected) : calculateFee(net, storeFee);
  const pricing = {
    ...price,
    transactionFeeAmount: shownFee,
    total: net + shownFee,
  };
  const discountRequestRef = useRef(0);
  const [emailPromptOpen, setEmailPromptOpen] = useState(false);
  const [promptEmail, setPromptEmail] = useState("");
  const [promptError, setPromptError] = useState<string | null>(null);
  const emailPromptResolveRef = useRef<((value: string | null) => void) | null>(
    null,
  );
  useEmbedOverlay(emailPromptOpen);

  const emailOk = useMemo(() => isValidCheckoutEmail(email), [email]);
  // Stays open once shown, so editing the email does not hide the fields.
  const [detailsShown, setDetailsShown] = useState(emailOk);
  if (emailOk && !detailsShown) setDetailsShown(true);
  const discountOk = !discountCode.trim() || discountStatus === "valid";
  const parsedAmount = useMemo(() => {
    if (!customAmountEnabled) return undefined;
    try {
      return parseCustomCheckoutAmount(amount);
    } catch {
      return undefined;
    }
  }, [amount, customAmountEnabled]);
  const amountOk =
    !customAmountEnabled ||
    (parsedAmount !== undefined && parsedAmount === appliedAmount);
  // Paying mid-reload would charge for the previous choice.
  const updating = useCheckoutUpdating();
  const paypalReady =
    discountOk && discountStatus !== "checking" && amountOk && !updating;
  const paymentReady = emailOk && paypalReady;
  const isFreePurchase = pricing.total === 0;
  const isForeverFreeSubscription =
    isSubscription && isFreePurchase && !discountPeriods;

  useEffect(() => {
    setAmount(formatCustomCheckoutAmount(appliedAmount));
    setAmountError(null);
  }, [appliedAmount]);

  function applyCustomAmount() {
    if (!customAmountEnabled) return;
    let nextAmount: number;
    try {
      const parsed = parseCustomCheckoutAmount(amount);
      if (parsed === undefined) throw new Error("Amount is required");
      nextAmount = parsed;
    } catch {
      setAmountError("Enter an amount between 0 and 10,000,000.00");
      return;
    }

    setAmountError(null);
    setAmount(formatCustomCheckoutAmount(nextAmount));
    if (nextAmount === appliedAmount) return;

    const next = new URLSearchParams(searchParams.toString());
    if (nextAmount === defaultProductPrice) next.delete("amount");
    else next.set("amount", formatCustomCheckoutAmount(nextAmount));
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }

  const applyDiscountCode = useCallback(
    async (value: string) => {
      const code = value.trim();
      const requestId = ++discountRequestRef.current;
      if (!code) {
        setDiscountStatus("idle");
        setDiscountError(null);
        setDiscountPeriods(null);
        setPricing(fullPrice);
        return;
      }

      setDiscountStatus("checking");
      setDiscountError(null);
      try {
        const preview = await fetchDiscountPreview(
          productId,
          code,
          customAmount,
          custom,
        );
        if (requestId !== discountRequestRef.current) return;
        setDiscountCode(preview.code || code);
        setPricing(preview);
        setDiscountPeriods(preview.subscriptionPeriods || null);
        setDiscountStatus("valid");
      } catch (error) {
        if (requestId !== discountRequestRef.current) return;
        setDiscountStatus("invalid");
        setDiscountPeriods(null);
        setDiscountError(
          error instanceof Error ? error.message : "Discount code is invalid",
        );
        setPricing(fullPrice);
      }
    },
    [custom, customAmount, productId, productPrice],
  );

  useEffect(() => {
    if (!normalizedInitialDiscountCode) return;
    setDiscountVisible(true);
    setDiscountCode(normalizedInitialDiscountCode);
    void applyDiscountCode(normalizedInitialDiscountCode);
  }, [applyDiscountCode, normalizedInitialDiscountCode]);

  useEffect(() => {
    if (discountCode.trim() && discountStatus === "valid") {
      void applyDiscountCode(discountCode);
      return;
    }
    setPricing(fullPrice);
  }, [
    configurationKey,
    productPrice,
  ]);

  useEffect(() => {
    if (!affiliateRef) return;
    void trackAffiliateVisit(productId, affiliateRef);
  }, [productId, affiliateRef]);

  useEffect(() => {
    // A third-party box has no visitor id of its own to identify.
    if (!emailOk || isEmbedPage()) return;
    const trimmedEmail = email.trim().toLowerCase();
    const timeout = window.setTimeout(() => {
      void identifyAnalyticsVisitor({
        storeId,
        visitorId: getAnalyticsVisitorId(storeId),
        email: trimmedEmail,
      });
    }, 800);
    return () => window.clearTimeout(timeout);
  }, [email, emailOk, storeId]);

  const onSuccess = useCallback(
    (orderId: string) => {
      setOrderCompleted(true);
      router.push(successPagePath(orderId));
    },
    [router],
  );

  /** A converted amount is shown so the buyer knows what they will pay. */
  function choice(
    id: string,
    conversion?: { currency: string; factor: number },
  ) {
    if (!conversion) return {};
    const total = formatProductPageMoney(
      convertAmount(net + feeFor(id), conversion),
      conversion.currency,
    );
    return { label: `Continue · ${total}` };
  }

  async function onComplete() {
    setSubmitting(true);
    setCompleteError(null);
    try {
      const { order } = await completeFreePurchase({
        productId,
        customAmount,
        custom: checkoutCustom,
        customerEmail: email.trim(),
        customerName: name.trim() || undefined,
        discountCode:
          discountStatus === "valid"
            ? discountCode.trim() || undefined
            : undefined,
        affiliateCode: affiliateRef,
        marketingOptIn,
      });
      setOrderCompleted(true);
      router.push(successPagePath(order.id));
    } catch (error) {
      setCompleteError(
        error instanceof Error ? error.message : "Could not complete purchase",
      );
      setSubmitting(false);
    }
  }

  async function onSubscribeWithPayPal() {
    setSubmitting(true);
    setCompleteError(null);
    const tab = openPaymentTab(displays?.paypal);
    try {
      const { approvalUrl, orderId } = await startPayPalSubscriptionCheckout({
        productId,
        custom: checkoutCustom,
        customerEmail: email.trim(),
        customerName: name.trim() || undefined,
        discountCode:
          discountStatus === "valid"
            ? discountCode.trim() || undefined
            : undefined,
        affiliateCode: affiliateRef,
        marketingOptIn,
      });
      setOrderCompleted(true);
      openCheckout({ checkoutUrl: approvalUrl }, tab);
      if (tab) {
        setPaypalWaiting(orderId);
        setSubmitting(false);
      }
    } catch (error) {
      tab?.close();
      setCompleteError(
        error instanceof Error
          ? error.message
          : "Could not start subscription",
      );
      setSubmitting(false);
    }
  }

  function requestCheckoutEmail(): Promise<string | null> {
    if (emailOk) return Promise.resolve(null);
    // Browser autofill can fill the field without React seeing a change, so
    // check what the buyer actually sees before asking again.
    const visibleEmail = (
      document.querySelector<HTMLInputElement>('input[name="email"]')?.value ??
      ""
    ).trim();
    if (isValidCheckoutEmail(visibleEmail)) {
      setEmail(visibleEmail);
      return Promise.resolve(visibleEmail);
    }
    return new Promise((resolve) => {
      emailPromptResolveRef.current = resolve;
      setPromptEmail(email.trim());
      setPromptError(null);
      setEmailPromptOpen(true);
    });
  }

  function submitEmailPrompt() {
    const value = promptEmail.trim();
    if (!isValidCheckoutEmail(value)) {
      setPromptError("Enter a valid email");
      return;
    }
    const resolve = emailPromptResolveRef.current;
    emailPromptResolveRef.current = null;
    setEmail(value);
    setEmailPromptOpen(false);
    resolve?.(value);
  }

  const discountAllowed = !customAmountEnabled && !seatAddOn;
  const discountLink = discountAllowed && !discountVisible;
  const noteLink = allowNote && !noteVisible;

  /** The embed hides its form behind a pop-up, which must sit outside it. */
  const inBody = (node: ReactNode) =>
    isEmbedPage() ? createPortal(node, document.body) : node;

  return (
    <div className="divide-y divide-border">
      {!seatAddOn && (
      <section className="space-y-4 p-6">
        {!seatAddOn && (
          <>
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          readOnly={Boolean(lockedEmail)}
          onBlur={() => setTouched(true)}
          placeholder="you@example.com"
          required
          error={
            touched && !emailOk
              ? email.trim()
                ? "Enter a valid email"
                : "Email is required"
              : undefined
          }
        />
        {detailsShown && (
          <Input
            label="Name (optional)"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Doe"
          />
        )}
          </>
        )}

        {!seatAddOn && detailsShown && (
        <label className="flex items-start gap-2 text-xs leading-5 text-muted">
          <input
            type="checkbox"
            checked={marketingOptIn}
            onChange={(event) => setMarketingOptIn(event.target.checked)}
            className="mt-1 accent-[var(--accent)]"
          />
          Send me product updates and offers
        </label>
        )}

        {(noteLink || discountLink) && (
          <div className="flex items-center gap-3 text-xs font-medium text-accent-dark">
            {discountLink && (
              <button
                type="button"
                onClick={() => setDiscountVisible(true)}
                className="cursor-pointer hover:underline"
              >
                Add discount code
              </button>
            )}
            {noteLink && discountLink && (
              <span aria-hidden className="h-3 w-px bg-border" />
            )}
            {noteLink && (
              <button
                type="button"
                onClick={() => setNoteVisible(true)}
                className="cursor-pointer hover:underline"
              >
                Add a note
              </button>
            )}
          </div>
        )}

        {discountAllowed && discountVisible && (
            <div className="space-y-2">
              <Input
                label="Discount code"
                name="discountCode"
                value={discountCode}
                onChange={(event) => {
                  discountRequestRef.current += 1;
                  setDiscountCode(event.target.value.toUpperCase());
                  setDiscountStatus("idle");
                  setDiscountError(null);
                  setDiscountPeriods(null);
                  setPricing(fullPrice);
                }}
                onBlur={() => void applyDiscountCode(discountCode)}
                placeholder="WELCOME10"
                error={discountError || undefined}
              />
              {discountStatus === "checking" && (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <HugeiconsIcon icon={RefreshIcon} className="animate-spin" size={14} />
                  Checking discount code…
                </p>
              )}
              {discountStatus === "valid" && (
                <p className="text-sm text-emerald-600">
                  Discount applied
                  {isSubscription && discountPeriods
                    ? ` for the first ${discountPeriods} billing ${discountPeriods === 1 ? "period" : "periods"}`
                    : ""}
                  .
                </p>
              )}
            </div>
        )}

        {allowNote && noteVisible && (
          <div>
            <label
              htmlFor="checkout-note"
              className="text-sm font-medium text-foreground"
            >
              Note
            </label>
            <textarea
              id="checkout-note"
              name="note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
              rows={3}
              placeholder={
                notePlaceholder?.trim() || "Add any details for this order"
              }
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-stone-400 focus:border-accent focus:ring-3 focus:ring-accent/25"
            />
            <button
              type="button"
              onClick={() => {
                setNoteVisible(false);
                setNote("");
              }}
              className="mt-1 w-fit cursor-pointer text-xs text-muted hover:text-foreground"
            >
              Remove note
            </button>
          </div>
        )}
      </section>
      )}

      <section className="space-y-3 p-6 pt-3">

        {customAmountEnabled && (
          <div className="space-y-1 pb-2">
            <Input
              label={`Pay what you want (${currency})`}
              type="number"
              name="customAmount"
              min="0"
              max="10000000"
              step="0.01"
              inputMode="decimal"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setAmountError(null);
              }}
              onBlur={applyCustomAmount}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyCustomAmount();
                }
              }}
              error={amountError || undefined}
              required
            />
            {!amountError && !amountOk && (
              <p className="text-xs text-muted">
                Press Enter or leave the field to apply this amount.
              </p>
            )}
          </div>
        )}

        <h3 className="text-sm font-semibold tracking-wide text-foreground">
          {isSubscription ? "Subscription summary" : "Order summary"}
        </h3>
        {/* The "/ month" after the prices already says it. */}
        {billingSummary && !priceSuffix && (
          <p className="text-xs text-muted">{billingSummary}</p>
        )}
        <div
          // Above the method tiles the line runs the full width of the card.
          className={`space-y-2 border-b border-border text-sm ${severalMethods && !isFreePurchase ? "-mx-6 px-6" : ""}`}
        >
          {seatAddOn ? (
            <div className="mt-4 flex items-center gap-3">
              <ExtraSeatsPicker
                key={extraSeats}
                extraSeats={extraSeats}
                label={extraSeatLabel}
                min={1}
                max={maxExtraSeats}
                onChange={onExtraSeatsChange}
              />
              <span>{formatProductPageMoney(extraSeatsPrice, currency)}</span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted">{productName}</span>
              <span>
                {formatProductPageMoney(
                  pricing.subtotal - extraSeatsPrice,
                  currency,
                )}
                {priceSuffix}
              </span>
            </div>
          )}
          {extraSeatsEnabled && (
            <div className="mt-4 flex items-center gap-3">
              <ExtraSeatsPicker
                key={extraSeats}
                extraSeats={extraSeats}
                label={extraSeatLabel}
                min={seatAddOn ? 1 : 0}
              />
              <span>
                {formatProductPageMoney(extraSeatsPrice, currency)}
                {extraSeats > 0 ? priceSuffix : ""}
              </span>
            </div>
          )}
          {pricing.discountAmount > 0 && (
            <div className="flex items-center justify-between gap-4 text-emerald-600">
              <span>
                Discount
                {isSubscription && discountPeriods
                  ? ` · first ${discountPeriods} ${discountPeriods === 1 ? "period" : "periods"}`
                  : ""}
              </span>
              <span>
                -{formatProductPageMoney(pricing.discountAmount, currency)}
              </span>
            </div>
          )}
          {pricing.transactionFeeAmount > 0 && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted">
                {methods.find((method) => method.id === selected)?.name}{" "}
                transaction fee
              </span>
              <span>
                {formatProductPageMoney(
                  pricing.transactionFeeAmount,
                  currency,
                )}
              </span>
            </div>
          )}
          {hasTrial && trialDueDate && (
            <div className="flex items-center justify-between gap-4 text-emerald-600">
              <span>Due today · {trialDays}-day free trial</span>
              <span>{formatProductPageMoney(0, currency)}</span>
            </div>
          )}
          <div
            aria-busy={updating}
            className={`flex items-center justify-between gap-4 py-3 font-semibold ${updating ? "opacity-50" : ""}`}
          >
            <span>
              {!isSubscription
                ? "Total"
                : hasTrial && trialDueDate
                  ? `Due on ${trialDueDate}`
                  : "Due per period"}
            </span>
            <span>
              {formatProductPageMoney(pricing.total, currency)}
              {priceSuffix}
            </span>
          </div>
        </div>

        {completeError && (
          <p className="rounded-lg bg-[#fdf0f0] px-3 py-2 text-sm text-[#b3403a]">
            {completeError}
          </p>
        )}

        {severalMethods &&
          !(isFreePurchase && (!isSubscription || isForeverFreeSubscription)) && (
            <PaymentMethodTiles
              methods={methods}
              selected={selected}
              onSelect={setPicked}
            />
          )}

        {isFreePurchase && (!isSubscription || isForeverFreeSubscription) ? (
          <div className="space-y-2">
            <Button
              type="button"
              className="w-full bg-accent hover:bg-accent-hover"
              disabled={!paymentReady || submitting}
              onClick={onComplete}
            >
              {submitting
                ? "Completing…"
                : isForeverFreeSubscription
                  ? "Start free subscription"
                  : "Complete"}
            </Button>
            {!paymentReady && (
              <p className="text-center text-xs text-muted">
                Enter your details above to complete
                {isForeverFreeSubscription ? " the subscription" : " the purchase"}.
              </p>
            )}
          </div>
        ) : isSubscription ? (
          <div className="space-y-2">
            {paypalClientId && shows("paypal") && paypalWaiting && (
              <PaymentWaiting
                orderId={paypalWaiting}
                onCancel={() => {
                  setPaypalWaiting(undefined);
                  setOrderCompleted(false);
                }}
              />
            )}
            {paypalClientId && shows("paypal") && !paypalWaiting && (
              <button
                type="button"
                className={`${payPalButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
                disabled={!paymentReady || submitting}
                onClick={() => void onSubscribeWithPayPal()}
              >
                {submitting ? "Redirecting to PayPal…" : "Subscribe with PayPal"}
              </button>
            )}
            {stripeEnabled && shows("stripe") && (
              <StripeCheckoutButton
                productId={productId}
                custom={checkoutCustom}
                customerEmail={email.trim()}
                customerName={name.trim() || undefined}
                discountCode={
                  discountStatus === "valid"
                    ? discountCode.trim() || undefined
                    : undefined
                }
                affiliateCode={affiliateRef}
                marketingOptIn={marketingOptIn}
                display={displays?.stripe}
                onWaiting={setOrderCompleted}
                disabled={!paymentReady || submitting}
                label="Subscribe with Stripe"
                {...choice("stripe")}
              />
            )}
            {pluginProviders.filter(({ id }) => shows(id)).map((provider) => {
              const display = displays?.[provider.id];
              // Card forms sit on the page unless the seller chose otherwise.
              const Checkout =
                provider.cardForm && (display ?? "inline") === "inline"
                  ? PluginCardCheckout
                  : PluginCheckoutButton;
              return (
                <Checkout
                  subscription
                  key={provider.id}
                  provider={provider}
                  {...choice(provider.id, provider.conversion)}
                  productId={productId}
                  custom={checkoutCustom}
                  customerEmail={email.trim()}
                  customerName={name.trim() || undefined}
                  discountCode={
                    discountStatus === "valid"
                      ? discountCode.trim() || undefined
                      : undefined
                  }
                  affiliateCode={affiliateRef}
                  marketingOptIn={marketingOptIn}
                  display={display}
                  onWaiting={setOrderCompleted}
                  disabled={!paymentReady || submitting}
                />
              );
            })}
            {!stripeEnabled && !paypalClientId && !pluginProviders.length && (
              <p className="rounded-lg bg-[#f7f7f8] px-3 py-2 text-sm text-muted">
                No payment method is available for this subscription. A valid
                forever-free discount can still complete without payment.
              </p>
            )}
            {!paymentReady && (
              <p className="text-center text-xs text-muted">
                Enter your details above to start the subscription.
              </p>
            )}
          </div>
        ) : (
          <>
            {paypalClientId && shows("paypal") && (
              <PayPalButtons
                productId={productId}
                customAmount={customAmount}
                custom={checkoutCustom}
                customerEmail={email.trim()}
                customerName={name.trim() || undefined}
                discountCode={
                  discountStatus === "valid"
                    ? discountCode.trim() || undefined
                    : undefined
                }
                affiliateCode={affiliateRef}
                marketingOptIn={marketingOptIn}
                clientId={paypalClientId}
                mode={mode}
                currency={currency}
                disabled={!paypalReady}
                onBeforeCapture={requestCheckoutEmail}
                onSuccess={onSuccess}
              />
            )}
            {stripeEnabled && shows("stripe") && (
              <StripeCheckoutButton
                productId={productId}
                customAmount={customAmount}
                custom={checkoutCustom}
                customerEmail={email.trim()}
                customerName={name.trim() || undefined}
                discountCode={
                  discountStatus === "valid"
                    ? discountCode.trim() || undefined
                    : undefined
                }
                affiliateCode={affiliateRef}
                marketingOptIn={marketingOptIn}
                display={displays?.stripe}
                onWaiting={setOrderCompleted}
                disabled={!paymentReady}
                {...choice("stripe")}
              />
            )}
            {pluginProviders.filter(({ id }) => shows(id)).map((provider) => {
              const display = displays?.[provider.id];
              // Card forms sit on the page unless the seller chose otherwise.
              const Checkout =
                provider.cardForm && (display ?? "inline") === "inline"
                  ? PluginCardCheckout
                  : PluginCheckoutButton;
              return (
                <Checkout
                  key={provider.id}
                  provider={provider}
                  {...choice(provider.id, provider.conversion)}
                  productId={productId}
                  customAmount={customAmount}
                  custom={checkoutCustom}
                  customerEmail={email.trim()}
                  customerName={name.trim() || undefined}
                  discountCode={
                    discountStatus === "valid"
                      ? discountCode.trim() || undefined
                      : undefined
                  }
                  affiliateCode={affiliateRef}
                  marketingOptIn={marketingOptIn}
                  display={display}
                  onWaiting={setOrderCompleted}
                  disabled={!paymentReady}
                />
              );
            })}
            {!stripeEnabled && !paypalClientId && !pluginProviders.length && (
              <p className="rounded-lg bg-[#f7f7f8] px-3 py-2 text-sm text-muted">
                This seller hasn&apos;t connected a payment method yet. A valid
                free discount can still complete without payment.
              </p>
            )}
            {severalMethods && !paymentReady && (
              <p className="text-center text-xs text-muted">
                Enter your details above to pay.
              </p>
            )}
          </>
        )}
        {/* {!paymentReady && (
          <p className="text-center text-sm text-muted">
            Complete the required details and apply or remove any discount code
            to enable payment.
          </p>
        )} */}
      </section>

      {emailPromptOpen &&
        inBody(
        <div className="fixed inset-0 z-[110] grid place-items-center bg-[#222129]/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-sm rounded-2xl border border-[#e8e8ee] bg-white p-6 shadow-[0_24px_60px_rgba(25,24,31,0.25)]">
            <h2 className="text-lg font-semibold text-[#2a2a33]">
              Almost done
            </h2>
            <p className="mt-1 text-sm text-muted">
              Enter your email so we can send your purchase and receipt.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                submitEmailPrompt();
              }}
              className="mt-4 space-y-3"
            >
              <Input
                label="Email"
                type="email"
                required
                value={promptEmail}
                autoFocus
                onChange={(event) => setPromptEmail(event.target.value)}
                placeholder="you@example.com"
                error={promptError || undefined}
              />
              <Button type="submit" className="w-full">
                Continue
              </Button>
            </form>
          </div>
        </div>,
        )}

      <ReportIssueButton
        productId={productId}
        email={emailOk ? email.trim() : undefined}
      />

      {abandonmentEnabled && (
        <AbandonmentSurvey
          storeId={storeId}
          productId={productId}
          question={abandonmentQuestion?.trim() || DEFAULT_ABANDONMENT_QUESTION}
          options={abandonmentOptions}
          hasEmail={emailOk}
          email={email.trim() || undefined}
          completed={orderCompleted}
        />
      )}
    </div>
  );
}
