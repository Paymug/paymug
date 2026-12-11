import { getSessionUser } from "@/lib/auth";
import {
  findManualInvoice,
  parseInvoiceLines,
  parseInvoiceCustomer,
  priceInvoiceLines,
  updateManualInvoice,
} from "@/lib/manual-invoices";
import { jsonError } from "@/lib/utils";

/** Edits an unpaid invoice, or marks it as paid. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const invoice = await findManualInvoice((await params).id, user.id);
  if (!invoice) return jsonError("Invoice not found", 404);
  if (invoice.status === "paid") {
    return jsonError("A paid invoice cannot be changed", 409);
  }
  const body = ((await request.json().catch(() => null)) || {}) as Record<
    string,
    unknown
  >;
  let patch: Parameters<typeof updateManualInvoice>[1];
  try {
    patch =
      body.status === "paid"
        ? { status: "paid" }
        : {
            ...(await priceInvoiceLines(
              parseInvoiceLines(body.lines),
              invoice,
              invoice,
            )),
            ...parseInvoiceCustomer(body),
          };
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Invalid invoice");
  }
  await updateManualInvoice(invoice, patch);
  return Response.json({ ok: true });
}
