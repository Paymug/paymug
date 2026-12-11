import { getSessionUser } from "@/lib/auth";
import {
  createManualInvoice,
  parseInvoiceCustomer,
  parseInvoiceLines,
  priceInvoiceLines,
} from "@/lib/manual-invoices";
import { getStoreById } from "@/lib/stores";
import { jsonError } from "@/lib/utils";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const store = await getStoreById(user.activeStoreId, user.id, user.environment);
  if (!store) return jsonError("Store not found", 404);
  const body = ((await request.json().catch(() => null)) || {}) as Record<
    string,
    unknown
  >;
  const owner = {
    userId: user.id,
    storeId: store.id,
    environment: user.environment,
  };
  let input;
  try {
    input = {
      ...(await priceInvoiceLines(parseInvoiceLines(body.lines), owner)),
      ...parseInvoiceCustomer(body),
    };
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Invalid invoice");
  }
  const invoice = await createManualInvoice({ ...input, ...owner });
  return Response.json({ invoice }, { status: 201 });
}
