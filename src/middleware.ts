import { NextResponse, type NextRequest } from "next/server";
import {
  isSandboxPath,
  STORE_MODE_HEADER,
  stripSandboxPrefix,
} from "./lib/store-mode.utils";

/** Serves `/sandbox/<path>` with the same route as `/<path>`, marked as sandbox. */
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete(STORE_MODE_HEADER);
  if (!isSandboxPath(request.nextUrl.pathname)) {
    return NextResponse.next({ request: { headers } });
  }

  headers.set(STORE_MODE_HEADER, "sandbox");
  const url = request.nextUrl.clone();
  url.pathname = stripSandboxPrefix(url.pathname);
  const response = NextResponse.rewrite(url, { request: { headers } });
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
