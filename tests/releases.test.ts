import { describe, expect, it } from 'vitest';
import { collectReleases, mergeReleases } from '../scripts/build-releases.mjs';
import { recentReleases, releaseChip } from '../src/lib/releases';

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
const fail = () => ({ ok: false, status: 403, json: async () => ({}) });

const release = (tag: string) => ({
  tag_name: tag,
  published_at: '2026-09-17T00:00:00Z',
  assets: [{ download_count: 40 }, { download_count: 2 }],
});

describe('collectReleases', () => {
  it('maps a successful fetch to tag, date and summed downloads', async () => {
    const { data, failures } = await collectReleases(['darkharasho/axilog'], {
      fetchImpl: async () => ok(release('v2.3.1')),
    });
    expect(failures).toEqual([]);
    expect(data['darkharasho/axilog']).toEqual({
      tag: 'v2.3.1',
      publishedAt: '2026-09-17T00:00:00Z',
      downloads: 42,
    });
  });

  it('records a failure instead of throwing', async () => {
    const { data, failures } = await collectReleases(['darkharasho/axidps'], {
      fetchImpl: async () => fail(),
    });
    expect(data).toEqual({});
    expect(failures).toEqual(['darkharasho/axidps']);
  });

  it('keeps the successes when only some repos fail', async () => {
    const { data, failures } = await collectReleases(
      ['darkharasho/axilog', 'darkharasho/axidps'],
      { fetchImpl: async (url: string) => (url.includes('axilog') ? ok(release('v1.0.0')) : fail()) },
    );
    expect(Object.keys(data)).toEqual(['darkharasho/axilog']);
    expect(failures).toEqual(['darkharasho/axidps']);
  });
});

describe('mergeReleases', () => {
  const previous = {
    'darkharasho/axilog': { tag: 'v2.3.0', publishedAt: '2026-08-01T00:00:00Z', downloads: 10 },
    'darkharasho/axidps': { tag: 'v0.1.0', publishedAt: '2026-07-01T00:00:00Z', downloads: 3 },
  };

  it('overwrites refreshed repos and preserves the rest', () => {
    const merged = mergeReleases(previous, {
      'darkharasho/axilog': { tag: 'v2.3.1', publishedAt: '2026-09-17T00:00:00Z', downloads: 42 },
    });
    expect(merged['darkharasho/axilog'].tag).toBe('v2.3.1');
    expect(merged['darkharasho/axidps'].tag).toBe('v0.1.0');
  });

  it('never empties the file when every fetch failed', () => {
    expect(mergeReleases(previous, {})).toEqual(previous);
  });
});

describe('releaseChip', () => {
  const now = new Date('2026-09-20T00:00:00Z');

  it('renders tag and recency', () => {
    expect(releaseChip({ tag: 'v2.3.1', publishedAt: '2026-09-17T00:00:00Z', downloads: 42 }, now))
      .toBe('v2.3.1 · 3d ago');
  });

  it('renders today as today', () => {
    expect(releaseChip({ tag: 'v9', publishedAt: '2026-09-20T00:00:00Z', downloads: 0 }, now))
      .toBe('v9 · today');
  });

  it('switches to months past 60 days', () => {
    expect(releaseChip({ tag: 'v1', publishedAt: '2026-03-20T00:00:00Z', downloads: 0 }, now))
      .toBe('v1 · 6mo ago');
  });

  it('returns undefined when there is no release', () => {
    expect(releaseChip(undefined, now)).toBeUndefined();
  });
});

describe('recentReleases', () => {
  const now = new Date('2026-09-20T00:00:00Z');
  const map = {
    'darkharasho/old': { tag: 'v1', publishedAt: '2026-01-01T00:00:00Z', downloads: 0 },
    'darkharasho/newest': { tag: 'v3', publishedAt: '2026-09-19T00:00:00Z', downloads: 0 },
    'darkharasho/middle': { tag: 'v2', publishedAt: '2026-09-01T00:00:00Z', downloads: 0 },
  };

  it('orders by publish date, newest first', () => {
    expect(recentReleases(map, 3, now).map((r) => r.repo)).toEqual([
      'darkharasho/newest',
      'darkharasho/middle',
      'darkharasho/old',
    ]);
  });

  it('honours the limit', () => {
    expect(recentReleases(map, 2, now)).toHaveLength(2);
  });

  it('carries the tag and a human recency for each entry', () => {
    expect(recentReleases(map, 1, now)[0]).toMatchObject({
      repo: 'darkharasho/newest',
      tag: 'v3',
      when: 'yesterday',
    });
  });

  it('skips entries with no tag rather than rendering a blank row', () => {
    const withBlank = { ...map, 'darkharasho/blank': { tag: '', publishedAt: '2026-09-20T00:00:00Z', downloads: 0 } };
    expect(recentReleases(withBlank, 4, now).map((r) => r.repo)).not.toContain('darkharasho/blank');
  });

  it('returns nothing when the release file is empty', () => {
    expect(recentReleases({}, 4, now)).toEqual([]);
  });
});

describe('feedItems', () => {
  const now = new Date('2026-11-30T00:00:00Z');
  const app = (id: string, repo: string, hidden = false) => ({ id, data: { name: id.toUpperCase(), repo, hidden } });

  it('is empty when there are no releases', async () => {
    const { feedItems } = await import('../src/lib/releases');
    expect(feedItems({}, [], 4, now)).toEqual([]);
  });

  it('names the app, links visible apps only, and falls back to the repo name', async () => {
    const { feedItems } = await import('../src/lib/releases');
    const map = {
      'darkharasho/axidps': { tag: 'v1.0.17', publishedAt: '2026-11-29T00:00:00Z', downloads: 1 },
      'darkharasho/secret': { tag: 'v0.1', publishedAt: '2026-11-28T00:00:00Z', downloads: 1 },
      'darkharasho/orphan': { tag: 'v2', publishedAt: '2026-11-27T00:00:00Z', downloads: 1 },
    };
    const items = feedItems(map, [app('axidps', 'darkharasho/axidps'), app('secret', 'darkharasho/secret', true)], 4, now);
    expect(items).toEqual([
      { name: 'AXIDPS', tag: 'v1.0.17', when: 'yesterday', href: '/apps/axidps' },
      { name: 'SECRET', tag: 'v0.1', when: '2d ago', href: undefined },
      { name: 'orphan', tag: 'v2', when: '3d ago', href: undefined },
    ]);
  });
});
