import { stripSandboxPrefix } from "./store-mode.utils";
import type { EmbedSnippetOptions } from "./product-embed.types";

function attribute(name: string, value: string | undefined, quote = '"') {
  if (!value) return "";
  const escaped = value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(quote === '"' ? /"/g : /'/g, quote === '"' ? "&quot;" : "&#39;");
  return ` ${name}=${quote}${escaped}${quote}`;
}

/** The code a seller pastes into their page. */
export function buildEmbedSnippet({
  origin,
  product,
  environment,
  email,
  discount,
  variant,
  ref,
  popup,
  content,
  custom,
}: EmbedSnippetOptions) {
  const entries = Object.entries(custom ?? {}).filter(
    ([key, value]) => key.trim() && value,
  );
  const attributes = [
    attribute("data-paymug-product", product.trim()),
    environment === "sandbox" ? ' data-paymug-mode="sandbox"' : "",
    attribute("data-paymug-email", email?.trim()),
    attribute("data-paymug-discount", discount?.trim()),
    attribute("data-paymug-variant", variant?.trim()),
    attribute("data-paymug-ref", ref?.trim()),
    popup ? ' data-paymug-popup="true"' : "",
    content ? ` data-paymug-content="${content}"` : "",
    entries.length
      ? attribute(
          "data-paymug-custom",
          JSON.stringify(Object.fromEntries(entries)),
          "'",
        )
      : "",
  ].join("");
  return [
    `<div${attributes}></div>`,
    `<script src="${origin.replace(/\/$/, "")}/embed.js" async></script>`,
  ].join("\n");
}

/** Where a box for this product loads from, for the dashboard preview. */
export function getEmbedPagePath(options: EmbedSnippetOptions) {
  const path = `/embed/${encodeURIComponent(options.product)}`;
  return options.environment === "sandbox" ? `/sandbox${path}` : path;
}

/** Only `/embed/...` pages are meant for a box. */
export function isEmbedPath(pathname: string) {
  return stripSandboxPrefix(pathname).startsWith("/embed/");
}
