import { stripSandboxPrefix } from "./store-mode.utils";

export function getCustomerAuthRedirectPath(value?: string): string {
  if (!value) return "/customer";
  const path = stripSandboxPrefix(value);
  return path === "/customer" ||
    path.startsWith("/customer/") ||
    /^\/invoices\/[\w-]+$/.test(path)
    ? value
    : "/customer";
}
