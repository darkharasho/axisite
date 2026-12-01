import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(root, 'data/plugins.json');

/** The registry's published index: names, full thumbnail URLs at the current
 *  tag and every version. The per-plugin files in the registry repo lack
 *  names and fall behind auto-listed releases, so they're not used. */
export const INDEX_URL = 'https://github.com/darkharasho/axidps-plugins/releases/download/index/index.json';

const thumbUrl = (t) => {
  const url = typeof t === 'string' ? t : t?.url;
  return typeof url === 'string' && url.startsWith('https://') ? url : undefined;
};

export function normalizePlugins(index) {
  const list = Array.isArray(index) ? index : (index?.plugins ?? []);
  return list
    .map((p) => {
      const out = {
        id: p.id,
        name: p.name ?? p.id,
        author: p.author ?? p.owner ?? '',
        description: p.description ?? '',
        repo: p.repo,
        version: p.versions?.at(-1)?.version,
      };
      const thumbnail = thumbUrl(p.thumbnail);
      if (thumbnail) out.thumbnail = thumbnail;
      return out;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** null means "keep what's committed": a failed or empty fetch must never
 *  blank the shelf's plugin row. */
export async function fetchPlugins({ fetchImpl = fetch } = {}) {
  try {
    const res = await fetchImpl(INDEX_URL, { headers: { 'user-agent': 'axisite-build' } });
    if (!res.ok) return null;
    const plugins = normalizePlugins(await res.json());
    return plugins.length > 0 ? plugins : null;
  } catch {
    return null;
  }
}

async function main() {
  const plugins = await fetchPlugins();
  if (!plugins) {
    console.warn('[plugins] kept committed data');
    return;
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(plugins, null, 2)}\n`);
  console.log(`[plugins] ${plugins.length} plugin(s) in data/plugins.json`);
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  await main();
}
