import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft02Icon,
} from "@hugeicons/core-free-icons";
import Link from "next/link";
import {
  dashboardButtonBaseClass,
  dashboardCardClass,
  dashboardPageClass,
  dashboardPageCopyClass,
} from "@/components/dashboard/dashboard.styles";
import { badgeBaseClass, badgeVariantClasses } from "@/components/ui.styles";
import { listAbandonmentResponses } from "@/lib/abandonment-responses";
import { getSessionUser } from "@/lib/auth";
import { listProductsByUser } from "@/lib/db";
import { getStoreById } from "@/lib/stores";
import { getTablePage } from "@/lib/table-preferences";
import { formatDateTimeInTimeZone } from "@/lib/timezone";
import {
  abandonmentSearchFields,
  matchesSearch,
} from "../../table-search.utils";
import { AbandonmentTable } from "./AbandonmentTable";

export default async function AbandonmentPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return null;

  const [responses, products] = await Promise.all([
    listAbandonmentResponses({
      userId: user.id,
      storeId: store.id,
      environment: user.environment,
    }),
    listProductsByUser(user.id, store.id, user.environment),
  ]);
  const productNames = new Map(
    products.map((product) => [product.id, product.name]),
  );
  const query = (await searchParams).q ?? "";
  const { rows, page, total } = await getTablePage(
    user.id,
    "abandonment",
    responses.filter((response) =>
      matchesSearch(
        query,
        abandonmentSearchFields({
          ...response,
          productName: response.productId
            ? productNames.get(response.productId)
            : undefined,
        }),
      ),
    ),
    (await searchParams).page,
  );

  return (
    <div className={dashboardPageClass}>
      <Link
        href="/dashboard/products"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
      >
        <HugeiconsIcon icon={ArrowLeft02Icon} size={15} aria-hidden />
        Back to products
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Abandonment responses
          </h1>
          <p className={`${dashboardPageCopyClass} mt-1`}>
            What visitors told you when they left checkout.
          </p>
        </div>
        <span
          className={`${badgeBaseClass} ${badgeVariantClasses.muted}`}
        >
          {responses.length} response{responses.length === 1 ? "" : "s"}
        </span>
      </div>

      {responses.length === 0 ? (
        <div className={`${dashboardCardClass} mt-6 px-6 py-14 text-center`}>
          <p className="text-sm font-medium">No abandonment responses yet</p>
          <p className="mt-1 text-sm text-muted">
            Turn on the abandonment popup in settings to start collecting
            feedback when visitors leave checkout.
          </p>
          <Link
            href="/dashboard/settings/growth"
            className={`${dashboardButtonBaseClass} mt-5 bg-accent text-dark hover:bg-accent-hover`}
          >
            Open settings
          </Link>
        </div>
      ) : (
        <AbandonmentTable
          page={page}
          total={total}
          rows={rows.map((response) => ({
            id: response.id,
            date: formatDateTimeInTimeZone(response.createdAt, user.timezone),
            productName: response.productId
              ? productNames.get(response.productId)
              : undefined,
            email: response.email || undefined,
            answer: response.answer || undefined,
            marketingOptIn: Boolean(response.marketingOptIn),
          }))}
        />
      )}
    </div>
  );
}
