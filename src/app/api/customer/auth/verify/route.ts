import {
  consumeCustomerAccessToken,
} from "@/lib/customer-accounts";
import { setCustomerSession } from "@/lib/customer-auth";
import { getRuntimeAbsoluteUrl } from "@/lib/runtime-env";
import { getCustomerAuthRedirectPath } from "@/lib/customer-auth-redirect";
import { getRequestMode } from "@/lib/request-mode";
import { modePath } from "@/lib/store-mode.utils";

export async function GET(request: Request) {
  const mode = await getRequestMode();
  const requestUrl = new URL(request.url);
  const token = requestUrl.searchParams.get("token");
  const nextPath = modePath(
    mode,
    getCustomerAuthRedirectPath(
      requestUrl.searchParams.get("next") || undefined,
    ),
  );
  if (!token) {
    return Response.redirect(
      await getRuntimeAbsoluteUrl(
        modePath(mode, "/customer/login?error=invalid_link"),
        request.url
      ),
      302
    );
  }
  const customer = await consumeCustomerAccessToken(token);
  if (customer?.environment !== mode) {
    return Response.redirect(
      await getRuntimeAbsoluteUrl(
        modePath(mode, "/customer/login?error=expired_link"),
        request.url
      ),
      302
    );
  }
  await setCustomerSession(customer.id);
  return Response.redirect(
    await getRuntimeAbsoluteUrl(nextPath, request.url),
    302
  );
}
