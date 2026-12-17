import type { Metadata } from "next";
import { EmbedFrame } from "./EmbedFrame";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

/** Pages shown inside `embed.js`'s box on a seller's own site. */
export default function EmbedLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <EmbedFrame>{children}</EmbedFrame>;
}
