import { reportPaymentIssue } from "@/lib/payment-issue-reports";
import { jsonError } from "@/lib/utils";

/** Lets a buyer tell the seller that paying did not work. */
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const productId = String(form.get("productId") || "");
    if (!productId) return jsonError("Product not found", 404);
    const email = form.get("email");
    await reportPaymentIssue({
      productId,
      description: String(form.get("description") || ""),
      email: typeof email === "string" ? email : undefined,
      images: form
        .getAll("images")
        .filter((item): item is File => item instanceof File && item.size > 0),
    });
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    return jsonError(
      error instanceof Error ? error.message : "Could not send the report",
    );
  }
}
