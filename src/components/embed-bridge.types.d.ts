/** What the embedded page tells the script on the seller's page. */
export type EmbedMessage =
  | { type: "ready" }
  | { type: "height"; height: number }
  | { type: "overlay"; open: boolean }
  | { type: "navigate"; url: string; fields?: Record<string, string | number> }
  | { type: "paid" };
