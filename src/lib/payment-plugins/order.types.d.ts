import type { Order } from "@/lib/types";

export interface PluginOrderScope {
  provider: string;
  userId: string;
  environment: Order["environment"];
}
