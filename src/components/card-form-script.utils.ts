const loading = new Map<string, Promise<void>>();

/** Loads a provider's script once. Both ask for it from them, never a copy. */
export function loadCardFormScript(
  src: string,
  attributes: Record<string, string> = {},
) {
  let script = loading.get(src);
  if (!script) {
    script = new Promise<void>((resolve, reject) => {
      const element = document.createElement("script");
      element.src = src;
      for (const [name, value] of Object.entries(attributes)) {
        element.setAttribute(name, value);
      }
      element.onload = () => resolve();
      element.onerror = () => {
        element.remove();
        loading.delete(src);
        reject(new Error("Could not load the card form"));
      };
      document.head.appendChild(element);
    });
    loading.set(src, script);
  }
  return script;
}
