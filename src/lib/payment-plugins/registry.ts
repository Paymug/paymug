import type { Plugin, PluginType } from "@paymug/plugin-sdk";
import { installedPlugins } from "@/generated/payment-plugins";

type PluginOf<T extends PluginType> = Extract<Plugin, { type: T }>;

/** Every installed plugin, or only those of one type. */
export function listPlugins<T extends PluginType = PluginType>(
  type?: T,
): PluginOf<T>[] {
  return installedPlugins.filter(
    (plugin): plugin is PluginOf<T> => !type || plugin.type === type,
  );
}

export function getPlugin<T extends PluginType = PluginType>(
  id: string,
  type?: T,
): PluginOf<T> | undefined {
  return listPlugins(type).find((plugin) => plugin.id === id);
}

export function getGatewayName(gateway: string): string {
  return getPlugin(gateway, "payment")?.name || gateway;
}
