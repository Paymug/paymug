import { redirect } from "next/navigation";
import { getPlugin } from "@/lib/payment-plugins/registry";
import { getPluginSettings } from "@/lib/payment-plugins/settings";
import { getTransferQrCode } from "@/lib/payment-plugins/transfer-qr";
import { getTransferReference } from "@/lib/payment-plugins/transfer";
import { Alert } from "@/components/ui";
import { LocalDateTime } from "@/components/LocalDateTime";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ProductDescription } from "@/components/ProductDescription";
import {
  buttonBaseClass,
  buttonVariantClasses,
  cardClass,
} from "@/components/ui.styles";
import { getOrderLicense } from "@/lib/commerce-features";
import { findOrderById, findProductForOrder } from "@/lib/db";
import { formatMoney } from "@/lib/format";
import {
  formatProductFileSize,
  getProductFileDownloadUrl,
} from "@/lib/product-files.utils";
import { PendingCaptureClient } from "./PendingCaptureClient";
import { PendingConfirmationClient } from "./PendingConfirmationClient";
import { getLicenseEntitlementSummary } from "@/lib/license-entitlements";
import { getProductPublicPath } from "@/lib/product-paths";
import { resolveProductRedirectUrl } from "@/lib/product-redirect-url";
import { AutoRedirect } from "./AutoRedirect";
import { AutoRefresh } from "./AutoRefresh";
import { PaymentSwitcher } from "./PaymentSwitcher";
import { getPaymentSwitch } from "./payment-switch.utils";
import { CopyReferenceButton } from "./CopyReferenceButton";
import { CopyValueButton } from "./CopyValueButton";
import { getRequestMode } from "@/lib/request-mode";
import { modePath } from "@/lib/store-mode.utils";
import { getOrderCharge } from "@/lib/currency.utils";
import { EmbedPaid } from "./EmbedPaid";
import type { CheckoutSuccessProps } from "./CheckoutSuccess.types";

/** The order's page. `embedded` drops the full-page layout for the embed. */
export async function CheckoutSuccess({
  orderId,
  embedded = false,
}: CheckoutSuccessProps) {

  if (!orderId) {
    return (
      <Shell embedded={embedded}>
        <h1 className="text-2xl font-bold">Missing order</h1>
        <p className="mt-2 text-muted">No order ID was provided.</p>
        {!embedded && (
          <Link
            href="/"
            className={`${buttonBaseClass} ${buttonVariantClasses.primary} mt-6`}
          >
            Home
          </Link>
        )}
      </Shell>
    );
  }

  const order = await findOrderById(orderId);
  if (!order) {
    return (
      <Shell embedded={embedded}>
        <h1 className="text-2xl font-bold">Order not found</h1>
        {!embedded && (
          <Link
            href="/"
            className={`${buttonBaseClass} ${buttonVariantClasses.primary} mt-6`}
          >
            Home
          </Link>
        )}
      </Shell>
    );
  }
  if (order.environment !== (await getRequestMode())) {
    redirect(
      modePath(
        order.environment,
        `${embedded ? "/embed" : ""}/checkout/success?orderId=${encodeURIComponent(order.id)}`,
      ),
    );
  }

  // PayPal may redirect here via return_url before Smart Buttons capture finishes
  if (order.status === "pending" && order.paypalOrderId) {
    return (
      <Shell embedded={embedded}>
        <PendingCaptureClient
          orderId={order.id}
          paypalOrderId={order.paypalOrderId}
          productName={order.productName}
        />
      </Shell>
    );
  }

  const plugin = getPlugin(order.gateway, "payment");
  if (order.status === "pending" && plugin?.transfer) {
    const settings = await getPluginSettings(plugin, order.storeId, order.environment);
    const qrCode = await getTransferQrCode(plugin, order, settings);
    const paymentSwitch = await getPaymentSwitch(order);
    return (
      <Shell embedded={embedded}>
        <div className="w-full text-left">
          <PaymentSwitcher
            options={paymentSwitch}
            showCurrent
            header={
              <>
                <h1 className="text-2xl font-bold">Complete your purchase</h1>
                <p className="mt-2 text-muted">Pay for {order.productName}.</p>
              </>
            }
          >
            <div className={`${cardClass} mt-6 w-full p-5 text-left`}>
              {qrCode && (
                <div className="mb-3 flex flex-col items-center gap-2 border-b border-border pb-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrCode}
                    alt="Bank transfer QR code"
                    className="w-44 max-w-full rounded-xl border border-border"
                  />
                  <p className="text-center text-sm text-muted">
                    Scan with your banking app, or enter the details below.
                  </p>
                </div>
              )}
              <Row
                label="Amount"
                value={formatMoney(
                  getOrderCharge(order).amount,
                  getOrderCharge(order).currency,
                )}
              />
              {plugin.transfer.details(settings).map(({ label, value }) => (
                <Row
                  key={label}
                  label={label}
                  value={
                    <span className="inline-flex items-center gap-1.5">
                      {value}
                      <CopyValueButton label={label} value={value} />
                    </span>
                  }
                />
              ))}
            </div>
            <div className="mt-4 w-full">
              <p className="text-sm font-semibold uppercase tracking-wide text-amber-800">
                Important: payment reference
              </p>
              <p className="mt-1 text-sm text-muted">
                Put this exact code in the transfer message. Without it your
                payment cannot be matched to your order.
              </p>
              <div className="mt-2 rounded-xl border-2 border-amber-400 bg-amber-50 p-5 text-center">
                <p className="select-all break-all font-mono text-2xl font-bold text-amber-950">
                  {getTransferReference(order.id)}
                </p>
              </div>
              <CopyReferenceButton value={getTransferReference(order.id)} />
            </div>
            {order.paymentFailureDetails && (
              <div className="mt-4 w-full text-left">
                <Alert>{order.paymentFailureDetails}</Alert>
              </div>
            )}
            <AutoRefresh seconds={15} />
          </PaymentSwitcher>
        </div>
      </Shell>
    );
  }

  if (order.status === "pending" && plugin) {
    return (
      <Shell embedded={embedded}>
        <PendingConfirmationClient productName={order.productName} />
      </Shell>
    );
  }

  if (order.status !== "paid") {
    const product = await findProductForOrder(order);
    const paymentSwitch =
      order.status === "failed" ? await getPaymentSwitch(order) : undefined;
    return (
      <Shell embedded={embedded}>
        <PaymentSwitcher
          options={paymentSwitch}
          showCurrent={false}
          header={
            <>
              <h1 className="text-2xl font-bold">Payment incomplete</h1>
              <p className="mt-2 text-muted">
                This order is currently <strong>{order.status}</strong>.
              </p>
            </>
          }
        >
          <Link
            href={
              embedded && product
                ? modePath(
                    order.environment,
                    `/embed/${encodeURIComponent(product.id)}`,
                  )
                : product
                  ? getProductPublicPath(product)
                  : `/p/${order.productId}`
            }
            className={`${buttonBaseClass} ${buttonVariantClasses.primary} mt-6`}
          >
            Try again
          </Link>
        </PaymentSwitcher>
      </Shell>
    );
  }

  const [product, license] = await Promise.all([
    findProductForOrder(order),
    getOrderLicense(order.userId, order.id),
  ]);
  const licenseEntitlement = license
    ? getLicenseEntitlementSummary(license)
    : undefined;
  const currentUpdatesIncluded = Boolean(
    licenseEntitlement?.perpetual && licenseEntitlement.updatesActive
  );
  const currentProductFiles = product?.productFiles || [];
  const productFiles = currentUpdatesIncluded
    ? [
        ...currentProductFiles,
        ...order.productFiles.filter(
          (orderFile) =>
            !currentProductFiles.some(
              (currentFile) => currentFile.id === orderFile.id
            )
        ),
      ]
    : order.productFiles.length
      ? order.productFiles
      : currentProductFiles;
  const deliveryContent = currentUpdatesIncluded
    ? product?.deliveryContent || order.deliveryContent
    : order.deliveryContent || product?.deliveryContent;
  const resolvedProductRedirect = product?.redirectUrl
    ? resolveProductRedirectUrl(product.redirectUrl, {
        orderId: order.id,
        email: order.customerEmail,
        productId: order.productId,
        custom: order.custom,
      })
    : undefined;
  // The seller's own template (may put custom data in the host, e.g. https://[custom][subdomain].example.com).
  // Buyer-supplied values are URL-encoded, so they cannot change the template's scheme or path. A result that is
  // not a valid http(s) URL (e.g. a missing custom value) is dropped.
  const productRedirectUrl = resolvedProductRedirect && isHttpUrl(resolvedProductRedirect)
    ? resolvedProductRedirect
    : undefined;
  const autoRedirectUrl = productRedirectUrl && (product?.autoRedirect ?? true) ? productRedirectUrl : undefined;

  return (
    <Shell embedded={embedded}>
      {embedded && <EmbedPaid />}
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl">
        ✓
      </div>
      <h1 className="mt-4 text-2xl font-bold tracking-tight">You&apos;re all set!</h1>
      <p className="mt-2 text-muted">
        Thanks for purchasing <strong className="text-foreground">{order.productName}</strong>.
      </p>

      <div className={`${cardClass} mt-8 w-full max-w-md p-6 text-left`}>
        <Row
          label="Amount"
          value={`${formatMoney(order.amount, order.currency)}${
            order.chargeCurrency && order.amount > 0
              ? ` (paid as ${formatMoney(getOrderCharge(order).amount, order.chargeCurrency)})`
              : ""
          }`}
        />
        <Row label="Email" value={order.customerEmail} />
        <Row label="Order ID" value={order.id.slice(0, 8) + "…"} />
        {order.paidAt && (
          <Row label="Paid at" value={<LocalDateTime value={order.paidAt} />} />
        )}
      </div>

      {deliveryContent && (
        <div className={`${cardClass} mt-4 w-full max-w-md border-accent/40 bg-accent-soft p-6 text-left`}>
          <h2 className="font-semibold">Your delivery</h2>
          <ProductDescription
            value={deliveryContent}
            className="mt-3"
          />
        </div>
      )}

      {!!productFiles.length && (
        <div className={`${cardClass} mt-4 w-full max-w-md border-accent/40 bg-accent-soft p-6 text-left`}>
          <h2 className="font-semibold">Your downloads</h2>
          <div className="mt-3 space-y-2">
            {productFiles.map((file) => (
              <a
                key={file.id}
                href={getProductFileDownloadUrl(order.id, file.id)}
                target={embedded ? "_blank" : undefined}
                className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-sm font-medium hover:ring-1 hover:ring-accent"
              >
                <span className="min-w-0 truncate">{file.name}</span>
                <span className="shrink-0 text-xs text-muted">
                  {formatProductFileSize(file.size)}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      {license && (
        <div className={`${cardClass} mt-4 w-full max-w-md border-accent/40 bg-accent-soft p-6 text-left`}>
          <h2 className="font-semibold">Your license key</h2>
          <code className="mt-3 block break-all rounded-lg bg-white px-3 py-2 text-sm">
            {license.title}
          </code>
          {licenseEntitlement?.perpetual && (
            <div className="mt-3 text-sm leading-6 text-muted">
              <p className="font-medium text-foreground">Lifetime use included</p>
              <p>
                {licenseEntitlement.updatesExpireAt ? (
                  <>
                    Updates included through{" "}
                    <LocalDateTime
                      value={licenseEntitlement.updatesExpireAt}
                      variant="date"
                    />
                    .
                  </>
                ) : (
                  "Updates are currently included."
                )}
              </p>
            </div>
          )}
        </div>
      )}

      {autoRedirectUrl && (
        <AutoRedirect url={autoRedirectUrl} embedded={embedded} />
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {productRedirectUrl && !autoRedirectUrl && (
          <a
            href={productRedirectUrl}
            // Out of the box: the seller's whole page moves.
            target={embedded ? "_top" : undefined}
            className={`${buttonBaseClass} ${buttonVariantClasses.primary}`}
          >
            Continue
          </a>
        )}
        <Link
          href={modePath(order.environment, "/customer/login")}
          target={embedded ? "_blank" : undefined}
          className={`${buttonBaseClass} ${buttonVariantClasses.outline}`}
        >
          Open customer portal
        </Link>
      </div>

      {product?.githubRepoOwner &&
        product.githubRepoName &&
        order.githubUsername && (
          <div className={`${cardClass} mt-4 w-full max-w-md p-6 text-left`}>
            <h2 className="font-semibold">GitHub repository access</h2>
            <p className="mt-2 text-sm text-muted">
              Repository:{" "}
              <strong className="text-foreground">
                {product.githubRepoOwner}/{product.githubRepoName}
              </strong>
            </p>
            <p className="mt-1 text-sm text-muted">
              GitHub account:{" "}
              <strong className="text-foreground">
                @{order.githubUsername}
              </strong>
            </p>
            <p className="mt-3 text-sm">
              {order.githubAccessStatus === "invited"
                ? "GitHub sent a repository invitation. Accept it from your GitHub notifications or email."
                : order.githubAccessStatus === "existing"
                  ? "This GitHub account already has repository access."
                  : order.githubAccessStatus === "error"
                    ? "Payment succeeded, but repository access could not be granted. Contact the seller."
                    : "Repository access is being prepared."}
            </p>
          </div>
        )}

      <p className="mt-8 text-sm text-muted">
        A purchase confirmation was sent to {order.customerEmail}.
      </p>
    </Shell>
  );
}

function Shell({
  children,
  embedded,
}: {
  children: React.ReactNode;
  embedded: boolean;
}) {
  if (embedded) {
    return (
      <div
        className={`${cardClass} flex w-full flex-col items-center p-5 text-center`}
      >
        {children}
      </div>
    );
  }
  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-12">
      <Logo />
      <div className="mt-10 flex w-full max-w-lg flex-col items-center text-center">
        {children}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2 text-sm last:border-0">
      <span className="text-muted">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.length > 0 && !url.hostname.startsWith(".") && !url.hostname.includes("..");
  } catch {
    return false;
  }
}
