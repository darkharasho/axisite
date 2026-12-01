import { describe, expect, it } from 'vitest';
import { GLYPH_PALETTE, glyph, glyphColor, groupByLane } from '../src/lib/lanes';

const a = (id: string, lane?: string, hidden = false) => ({ id, data: { name: id, lane, hidden } as any });

describe('groupByLane', () => {
  it('groups by lane in order, reference last, hidden dropped, names sorted', () => {
    const g = groupByLane([a('b', 'discord'), a('a', 'discord'), a('x', 'in-game', true), a('r'), a('o', 'suite')]);
    expect(g.map((x) => x.key)).toEqual(['suite', 'discord', 'reference']);
    expect(g[1].items.map((i) => i.id)).toEqual(['a', 'b']);
  });
});

describe('glyphColor', () => {
  it('is stable and comes from the palette', () => {
    expect(glyphColor('axiroster')).toBe(glyphColor('axiroster'));
    expect(GLYPH_PALETTE).toContain(glyphColor('axiroster'));
  });
  it('honours an explicit colour', () => {
    expect(glyphColor('x', '#123456')).toBe('#123456');
  });
});

describe('glyph', () => {
  it('skips the Axi / arcdps prefix', () => {
    expect(glyph('AxiRoster')).toBe('R');
    expect(glyph('arcdps_axipulse')).toBe('A');
    expect(glyph('Player outline')).toBe('P');
    expect(glyph('Axi')).toBe('A');
  });
});
