import { describe, expect, it } from 'vitest';
import { fetchPlugins, normalizePlugins } from '../scripts/build-plugins.mjs';

const index = {
  generated: '2026-11-30T00:00:00Z',
  plugins: [
    {
      id: 'someone.zeta', name: 'Zeta', author: 'someone', repo: 'someone/zeta',
      description: 'Z.', thumbnail: 'media/x.png', versions: [{ version: '0.2.0' }],
    },
    {
      id: 'darkharasho.alpha', name: 'Alpha', author: 'darkharasho', repo: 'darkharasho/alpha',
      description: 'A.', thumbnail: { url: 'https://raw.githubusercontent.com/darkharasho/alpha/v0.1.7/media/thumb.png' },
      versions: [{ version: '0.1.0' }, { version: '0.1.7' }],
    },
  ],
};

describe('normalizePlugins', () => {
  it('takes the latest version, keeps absolute thumbnails, drops relative ones, sorts by name', () => {
    const out = normalizePlugins(index);
    expect(out.map((p) => p.name)).toEqual(['Alpha', 'Zeta']);
    expect(out[0]).toEqual({
      id: 'darkharasho.alpha', name: 'Alpha', author: 'darkharasho', description: 'A.',
      repo: 'darkharasho/alpha', version: '0.1.7',
      thumbnail: 'https://raw.githubusercontent.com/darkharasho/alpha/v0.1.7/media/thumb.png',
    });
    expect(out[1].thumbnail).toBeUndefined();
  });

  it('accepts a bare plugin array too', () => {
    expect(normalizePlugins(index.plugins).length).toBe(2);
  });
});

describe('fetchPlugins', () => {
  it('returns null on a non-ok response', async () => {
    expect(await fetchPlugins({ fetchImpl: async () => ({ ok: false, status: 404, json: async () => ({}) }) })).toBeNull();
  });

  it('returns null when the fetch throws', async () => {
    expect(await fetchPlugins({ fetchImpl: async () => { throw new Error('offline'); } })).toBeNull();
  });

  it('returns null for an index with no plugins rather than an empty list', async () => {
    expect(await fetchPlugins({ fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ plugins: [] }) }) })).toBeNull();
  });
});
