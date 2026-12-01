/** Where an app is used. The map and the shelf both group by this, so a new
 *  app lands in both places from one frontmatter line. No lane = Reference. */
export const LANES = ['suite', 'in-game', 'beside', 'discord', 'guild'] as const;
export type Lane = (typeof LANES)[number];

export const LANE_META: Record<Lane, { label: string; order: number }> = {
  suite: { label: 'Start with', order: 0 },
  'in-game': { label: 'In game', order: 1 },
  beside: { label: 'Beside the game', order: 2 },
  discord: { label: 'Discord', order: 3 },
  guild: { label: 'Guild & builds', order: 4 },
};

export const REFERENCE = { key: 'reference', label: 'Reference' } as const;

/** The map leaves out `suite`: AxiOM is drawn as the map's footer instead. */
export const MAP_LANES: Lane[] = ['in-game', 'beside', 'discord', 'guild'];

type Laned = { id: string; data: { name: string; hidden: boolean; lane?: Lane } };
export type LaneGroup<T> = { key: Lane | 'reference'; label: string; items: T[] };

export function groupByLane<T extends Laned>(apps: T[]): LaneGroup<T>[] {
  const visible = apps
    .filter((a) => !a.data.hidden)
    .sort((a, b) => a.data.name.localeCompare(b.data.name));
  const groups: LaneGroup<T>[] = [...LANES]
    .sort((a, b) => LANE_META[a].order - LANE_META[b].order)
    .map((lane) => ({ key: lane, label: LANE_META[lane].label, items: visible.filter((a) => a.data.lane === lane) }));
  groups.push({ key: REFERENCE.key, label: REFERENCE.label, items: visible.filter((a) => !a.data.lane) });
  return groups.filter((g) => g.items.length > 0);
}

/** Tiles without an icon get a letter on one of these. They are CSS custom
 *  properties so the literals stay in the stylesheet's :root block. */
export const GLYPH_PALETTE = Array.from({ length: 6 }, (_, i) => `var(--site-glyph-${i + 1})`);

export function glyphColor(id: string, color?: string): string {
  if (color) return color;
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return GLYPH_PALETTE[hash % GLYPH_PALETTE.length];
}

export function glyph(name: string): string {
  const rest = name.replace(/^(axi|arcdps[ _-]?)/i, '').replace(/[^A-Za-z]/g, '');
  return (rest[0] ?? name.replace(/[^A-Za-z]/g, '')[0] ?? '?').toUpperCase();
}
