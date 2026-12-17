/** The seller page a box sits on, as "host/path" for the Sources list. */
export function getEmbedSource(from: string | undefined): string | undefined {
  if (!from) return undefined;
  try {
    const url = new URL(from);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    const path = url.pathname.replace(/\/+$/, "");
    return `${url.host.replace(/^www\./, "")}${path}`.slice(0, 200);
  } catch {
    return undefined;
  }
}
