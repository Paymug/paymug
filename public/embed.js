/*
 * Paymug payment embed.
 *
 *   <div data-paymug-product="your-product"></div>
 *   <script src="https://your-store/embed.js" async></script>
 */
(() => {
  // Loaded twice: just pick up new placeholders.
  if (window.Paymug) return window.Paymug.scan();

  const app = new URL(document.currentScript.src).origin;
  const embeds = [];
  const params = {
    paymugEmail: "email",
    paymugDiscount: "discount",
    paymugVariant: "variant",
    paymugRef: "ref",
    paymugPopup: "popup",
    paymugContent: "content",
    paymugPreview: "preview",
  };

  function address(options) {
    const mode = options.paymugMode === "sandbox" ? "/sandbox" : "";
    const url = new URL(
      `${mode}/embed/${encodeURIComponent(options.paymugProduct)}`,
      app,
    );
    for (const [option, name] of Object.entries(params)) {
      if (options[option]) url.searchParams.set(name, options[option]);
    }
    // The seller page, so the dashboard can show where payments start.
    url.searchParams.set("from", location.origin + location.pathname);
    try {
      const custom = JSON.parse(options.paymugCustom || "{}");
      for (const [name, value] of Object.entries(custom)) {
        url.searchParams.set(`[custom][${name}]`, String(value));
      }
    } catch {
      console.warn("Paymug: data-paymug-custom is not valid JSON");
    }
    return url.href;
  }

  function mount(box) {
    if (!box.dataset.paymugProduct || box.querySelector("iframe")) return;
    const frame = document.createElement("iframe");
    frame.src = address(box.dataset);
    frame.title = "Checkout";
    frame.allow = "payment";
    frame.style.cssText = "display:block;width:100%;height:480px;border:0";
    box.appendChild(frame);
    embeds.push({ box, frame });
  }

  /** Covers the whole page with the box's frame, keeping its place. */
  function overlay(embed, open) {
    const { box, frame } = embed;
    if (open === Boolean(embed.restore)) return;
    if (!open) return embed.restore();
    const saved = frame.style.cssText;
    const scroll = document.documentElement.style.overflow;
    box.style.minHeight = `${box.offsetHeight}px`;
    document.documentElement.style.overflow = "hidden";
    frame.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;z-index:2147483647";
    // The top layer escapes any box around the frame; the frame is not moved.
    if (frame.showPopover) {
      frame.popover = "manual";
      frame.showPopover();
    }
    embed.restore = () => {
      if (frame.popover) frame.removeAttribute("popover");
      frame.style.cssText = saved;
      box.style.minHeight = "";
      document.documentElement.style.overflow = scroll;
      embed.restore = undefined;
    };
  }

  /** Moves this page to the payment provider or the seller's redirect. */
  function navigate(address, fields) {
    let url;
    try {
      url = new URL(address);
    } catch {
      return;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return;
    if (!fields) return window.location.assign(url.href);
    const form = document.createElement("form");
    form.method = "POST";
    form.action = url.href;
    for (const [name, value] of Object.entries(fields)) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = String(value);
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  }

  window.addEventListener("message", ({ data, origin, source }) => {
    if (data?.source !== "paymug-embed") return;
    const embed = embeds.find((item) => item.frame.contentWindow === source);
    if (!embed || !/^https?:\/\//.test(origin)) return;
    // The store may redirect the box to its own domain, so the first hello
    // from our frame sets the address every later message must come from.
    if (data.type === "ready") embed.origin ||= origin;
    if (origin !== embed.origin) return;

    if (data.type === "ready") {
      // A new page in the box: nothing covers this one any more.
      overlay(embed, false);
      source.postMessage({ source: "paymug-host" }, origin);
    } else if (data.type === "height") {
      if (!embed.restore && Number(data.height) > 0) {
        embed.frame.style.height = `${Number(data.height)}px`;
      }
    } else if (data.type === "overlay") {
      overlay(embed, Boolean(data.open));
    } else if (data.type === "navigate") {
      navigate(data.url, data.fields);
    } else if (data.type === "paid") {
      embed.box.scrollIntoView({ block: "nearest" });
      embed.box.dispatchEvent(
        new CustomEvent("paymug:paid", {
          bubbles: true,
          detail: { product: embed.box.dataset.paymugProduct },
        }),
      );
    }
  });

  function scan() {
    for (const box of document.querySelectorAll("[data-paymug-product]")) {
      mount(box);
    }
  }

  window.Paymug = { scan };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scan);
  } else {
    scan();
  }
})();
