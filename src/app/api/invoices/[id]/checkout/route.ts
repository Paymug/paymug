import { startInvoicePayment } from "@/lib/invoice-payments";
import { getInvoiceViewer } from "@/lib/invoices";
import { findManualInvoice } from "@/lib/manual-invoices";
import { jsonError } from "@/lib/utils";

/** Starts a payment for a hand-made invoice. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const invoice = await findManualInvoice((await params).id);
  // Anyone with the link may pay it; startInvoicePayment refuses a paid one.
  if (!invoice || (invoice.status === "paid" && !(await getInvoiceViewer(invoice)))) {
    return jsonError("Invoice not found", 404);
  }
  const body = (await request.json().catch(() => null)) as {
    method?: unknown;
  } | null;
  try {
    return Response.json(
      await startInvoicePayment(invoice, String(body?.method), request.url),
    );
  } catch (error) {
    console.error("invoice checkout failed", error);
    return jsonError(
      error instanceof Error ? error.message : "Could not start payment",
    );
  }
}
