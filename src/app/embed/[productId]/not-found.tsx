import { cardClass } from "@/components/ui.styles";

export default function EmbedNotFound() {
  return (
    <p className={`${cardClass} p-6 text-center text-sm text-muted`}>
      This product is not available. Check the product ID in the embed code and that the product is published.
    </p>
  );
}
