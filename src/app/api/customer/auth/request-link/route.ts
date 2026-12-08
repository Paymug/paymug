import { z } from "zod";
import {
  customerHasPortalAccess,
  findCustomerByEmail,
  getOrCreateCustomerAccount,
  saveCustomerAccessToken,
} from "@/lib/customer-accounts";
import { sendCustomerPortalLoginEmail } from "@/lib/customer-portal-email";
import { createCustomerAccessToken } from "@/lib/customer-token.utils";
import { getRuntimeAbsoluteUrl } from "@/lib/runtime-env";
import { jsonError } from "@/lib/utils";
import { getRequestMode } from "@/lib/request-mode";
import { modePath } from "@/lib/store-mode.utils";

const requestLinkSchema = z.object({
  email: z.string().trim().email(),
  next: z.string().optional(),
});

export async function POST(request: Request) {
  const parsed = requestLinkSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Enter a valid email address");
  const email = parsed.data.email.toLowerCase();
  const mode = await getRequestMode();
  const [existingCustomer, hasOrders] = await Promise.all([
    findCustomerByEmail(email, mode),
    customerHasPortalAccess(email, mode),
  ]);
  if (existingCustomer || hasOrders) {
    const customer =
      existingCustomer || (await getOrCreateCustomerAccount(email, mode));
    const token = createCustomerAccessToken();
    await saveCustomerAccessToken(
      customer.id,
      token,
      new Date(Date.now() + 15 * 60 * 1000).toISOString()
    );
    const loginUrl = new URL(
      await getRuntimeAbsoluteUrl(
        modePath(mode, "/api/customer/auth/verify"),
        request.url,
      )
    );
    loginUrl.searchParams.set("token", token);
    if (parsed.data.next) loginUrl.searchParams.set("next", parsed.data.next);
    await sendCustomerPortalLoginEmail(email, loginUrl.toString(), mode);
  }
  return Response.json({
    ok: true,
    message:
      "If a customer account or email subscription is associated with that address, a sign-in link is on its way.",
  });
}
