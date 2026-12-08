import type { PayPalMode } from "./types";

/** Every public address of sandbox data starts with this; live addresses have no prefix. */
export const SANDBOX_PREFIX = "/sandbox";
export const STORE_MODE_HEADER = "x-paymug-mode";

export function isSandboxPath(pathname: string): boolean {
  return (
    pathname === SANDBOX_PREFIX || pathname.startsWith(`${SANDBOX_PREFIX}/`)
  );
}

export function stripSandboxPrefix(pathname: string): string {
  if (!isSandboxPath(pathname)) return pathname;
  return pathname.slice(SANDBOX_PREFIX.length) || "/";
}

/** Adds or removes the sandbox prefix of an app path such as `/buy/x?ref=y`. */
export function modePath(mode: PayPalMode, path: string): string {
  const [, pathname, rest] = /^([^?#]*)(.*)$/.exec(path) as RegExpExecArray;
  const bare = stripSandboxPrefix(pathname || "/");
  if (mode !== "sandbox") return `${bare}${rest}`;
  return `${SANDBOX_PREFIX}${bare === "/" ? "" : bare}${rest}`;
}

/** Browser only: keeps a request on the same side as the page that makes it. */
export function pagePath(path: string): string {
  return isSandboxPath(window.location.pathname)
    ? modePath("sandbox", path)
    : path;
}
