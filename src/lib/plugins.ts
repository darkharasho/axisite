import plugins from '../../data/plugins.json';

export type PluginInfo = {
  id: string;
  name: string;
  author: string;
  description: string;
  repo: string;
  thumbnail?: string;
  version?: string;
};

export function loadPlugins(): PluginInfo[] {
  return plugins as PluginInfo[];
}
