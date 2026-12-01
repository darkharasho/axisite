import { execSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import matter from 'gray-matter';
import { beforeAll, describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..');
const dist = (p: string) => resolve(root, 'dist', p);
const read = (p: string) => readFileSync(dist(p), 'utf8');

beforeAll(() => {
  execSync('npx astro build', { cwd: root, stdio: 'inherit' });
}, 180_000);

describe('build output', () => {
  it('emits the landing page and the 404 page', () => {
    expect(existsSync(dist('index.html'))).toBe(true);
    expect(existsSync(dist('404.html'))).toBe(true);
  });

  it('links the axi-design stylesheet from the CDN on every page', () => {
    for (const page of ['index.html', '404.html']) {
      expect(read(page)).toContain(
        'https://darkharasho.github.io/axi-design/v1/axi.css',
      );
    }
  });

  it('serves a favicon so no page load 404s for one', () => {
    for (const icon of ['favicon.svg', 'favicon.ico']) {
      expect(existsSync(dist(icon))).toBe(true);
    }
    for (const page of ['index.html', '404.html']) {
      expect(read(page)).toContain('rel="icon"');
    }
  });

  it('does not vendor a copy of axi.css', () => {
    expect(existsSync(resolve(root, 'public/axi.css'))).toBe(false);
    expect(existsSync(resolve(root, 'src/styles/axi.css'))).toBe(false);
  });

  // The custom domain and the canonical base are two halves of one fact. If
  // they disagree, every canonical URL points at a domain Pages does not serve.
  it('serves one custom domain, and makes it the canonical base', () => {
    const cname = readFileSync(resolve(root, 'public/CNAME'), 'utf8').trim();
    const config = readFileSync(resolve(root, 'astro.config.mjs'), 'utf8');
    expect(cname).toBe('axi.wiki');
    expect(config).toContain(`site: 'https://${cname}'`);
  });
});

const appSlugs = readdirSync(resolve(root, 'src/content/apps'))
  .filter((f) => f.endsWith('.md'))
  .map((f) => f.replace(/\.md$/, ''));

describe('hero', () => {
  it('opens with the hero: headline, AxiOM button and the releases window', () => {
    const html = read('index.html');
    expect(html).toContain('data-section="hero"');
    expect(html).toContain('Tools for Guild Wars 2 players.');
    expect(html).toContain('Get AxiOM');
    expect(html).toContain('data-window="releases"');
  });

  it('drops the old banner', () => {
    expect(read('index.html')).not.toContain('site-banner');
  });
});

describe('suite map', () => {
  const mapHtml = () => {
    const html = read('index.html');
    const start = html.indexOf('data-section="map"');
    const next = html.indexOf('data-section=', start + 1);
    return html.slice(start, next === -1 ? undefined : next);
  };

  it('follows the hero', () => {
    const html = read('index.html');
    expect(html.indexOf('data-section="hero"')).toBeLessThan(html.indexOf('data-section="map"'));
  });

  it('draws the lanes in order', () => {
    const map = mapHtml();
    const order = ['in-game', 'beside', 'discord', 'guild'].map((l) => map.indexOf(`data-lane="${l}"`));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('badges AxiDPS with its plugin count', () => {
    const count = JSON.parse(readFileSync(resolve(root, 'data/plugins.json'), 'utf8')).length;
    expect(mapHtml()).toContain(`+${count} plugins`);
  });

  it('leaves hidden apps and reference sites off the map', () => {
    const map = mapHtml();
    expect(map).not.toContain('/apps/arcdps-team-breakdown');
    expect(map).not.toContain('/apps/arcdps-wiki');
    expect(map).not.toContain('/apps/axi-design');
  });

  it('ends with AxiOM as the thing that installs it all', () => {
    expect(mapHtml()).toMatch(/Installs all of it[\s\S]*href="\/apps\/axiom\/"/);
  });
});

const plugins = JSON.parse(readFileSync(resolve(root, 'data/plugins.json'), 'utf8')) as {
  id: string; name: string; thumbnail?: string;
}[];

describe('shelf', () => {
  const visible = appSlugs.filter(
    (slug) => !/^hidden:\s*true\s*$/m.test(readFileSync(resolve(root, 'src/content/apps', `${slug}.md`), 'utf8')),
  );
  const hidden = appSlugs.filter((slug) => !visible.includes(slug));

  it('server-renders one tile per visible app and one per plugin', () => {
    const html = read('index.html');
    expect((html.match(/data-slug="/g) ?? []).length).toBe(visible.length + plugins.length);
  });

  it('gives every tile the attributes the filter script reads', () => {
    const html = read('index.html');
    const tiles = (html.match(/data-slug="/g) ?? []).length;
    expect((html.match(/data-category="/g) ?? []).length).toBe(tiles);
    expect((html.match(/data-search="/g) ?? []).length).toBe(tiles);
  });

  it('never shows a hidden app', () => {
    const html = read('index.html');
    for (const slug of hidden) expect(html).not.toContain(`data-slug="${slug}"`);
  });

  it('puts the plugins right after the in-game apps and the reference sites last', () => {
    const html = read('index.html');
    const sections = Array.from(html.matchAll(/data-section="([^"]+)"/g)).map((m) => m[1]);
    const shelf = sections.slice(sections.indexOf('suite'));
    expect(shelf[0]).toBe('suite');
    expect(shelf[shelf.indexOf('in-game') + 1]).toBe('plugins');
    expect(shelf.at(-1)).toBe('reference');
  });

  it('keeps the hero and the map outside the shelf the filter works on', () => {
    const html = read('index.html');
    const shelfAt = html.indexOf('data-shelf');
    expect(shelfAt).toBeGreaterThan(html.indexOf('data-section="map"'));
    expect(readFileSync(resolve(root, 'src/scripts/filter.client.ts'), 'utf8')).toContain('[data-shelf]');
  });

  it('marks beta apps', () => {
    expect(read('index.html')).toContain('site-tile__beta');
  });

  it('never renders an image without a source', () => {
    const html = read('index.html');
    expect(html).not.toMatch(/<img(?![^>]*\ssrc="[^"]+")[^>]*>/);
  });

  it('draws a letter for every plugin without a thumbnail', () => {
    const html = read('index.html');
    const bare = plugins.filter((p) => !p.thumbnail);
    expect(bare.length).toBeGreaterThan(0);
    for (const p of bare) {
      const at = html.indexOf(`data-slug="${p.id}"`);
      const tile = html.slice(at, html.indexOf('</a>', at));
      expect(tile, p.id).toContain('site-tile__glyph');
    }
  });

  // A hovered tile is transformed, which gives it its own stacking context; its
  // tooltip can only rise above the next row if the tile itself does.
  it('lifts a hovered or focused tile above its neighbours so its tooltip shows', () => {
    const css = readFileSync(resolve(root, 'src/styles/tiles.css'), 'utf8');
    const rule = css.match(/\.site-tile:hover,\s*\.site-tile:focus-visible\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(Number(rule.match(/z-index:\s*(\d+)/)?.[1] ?? 0)).toBeGreaterThan(0);
  });

  it('uses colour literals only in each stylesheet\'s first :root block', () => {
    for (const file of ['site.css', 'home.css', 'tiles.css']) {
      const css = readFileSync(resolve(root, 'src/styles', file), 'utf8');
      const rootBlock = css.match(/:root\s*\{[^}]*\}/)?.[0] ?? '';
      const rest = css.replace(rootBlock, '');
      expect(rest.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [], file).toEqual([]);
    }
  });
});

describe('app detail pages', () => {
  it.each(appSlugs)('emits a page for %s unless it is hidden', (slug) => {
    const source = readFileSync(resolve(root, 'src/content/apps', `${slug}.md`), 'utf8');
    const hidden = /^hidden:\s*true\s*$/m.test(source);
    expect(existsSync(dist(`apps/${slug}/index.html`))).toBe(!hidden);
  });

  it('links back to the landing page and ships the stylesheet', () => {
    const html = read('apps/axiom/index.html');
    expect(html).toContain('https://darkharasho.github.io/axi-design/v1/axi.css');
    expect(html).toContain('href="/"');
    expect(html).toContain('axi-prose');
  });
});

describe('AxiDPS plugins strip', () => {
  it('lists every plugin on the AxiDPS page', () => {
    const html = read('apps/axidps/index.html');
    expect(html).toContain('data-section="plugins"');
    for (const p of plugins) expect(html).toContain(p.name);
  });

  it('appears on no other app page', () => {
    expect(read('apps/axiom/index.html')).not.toContain('data-section="plugins"');
  });
});

describe('editorial pages', () => {
  it('emits a page for every entry in the pages collection', () => {
    const slugs = readdirSync(resolve(root, 'src/content/pages'))
      .filter((f) => f.endsWith('.md'))
      .map((f) => f.replace(/\.md$/, ''));
    expect(slugs.length).toBeGreaterThan(0);
    for (const slug of slugs) expect(existsSync(dist(`${slug}/index.html`))).toBe(true);
  });

  it('does not shadow the /apps route', () => {
    expect(existsSync(resolve(root, 'src/content/pages/apps.md'))).toBe(false);
  });

  it('renders editorial bodies in axi-prose', () => {
    expect(read('about/index.html')).toContain('axi-prose');
  });
});

describe('progressive enhancement', () => {
  it('server-renders no search input — the script injects it', () => {
    const html = read('index.html');
    // Astro inlines the small filter script directly into the page, so its
    // template-literal source (which builds the real <input> at runtime)
    // legitimately contains this text. Strip <script> content first so the
    // check reflects what's actually server-rendered into the DOM.
    const withoutScripts = html.replace(/<script[\s\S]*?<\/script>/g, '');
    expect(withoutScripts).not.toContain('id="app-search"');
    expect(html).toContain('data-filter-mount');
  });

  it('actually ships the filter script, not just its mount point', () => {
    const html = read('index.html');
    // The inverse of the check above: this string only exists inside
    // filter.client.ts's injected-markup template literal, so it can only
    // show up *inside* a <script> tag if the filter feature is bundled at
    // all. A mount div with no script behind it would fail this.
    const scripts = html.match(/<script[\s\S]*?<\/script>/g) ?? [];
    expect(scripts.some((s) => s.includes('Search the suite'))).toBe(true);
  });

  it('leaves every card visible and linked without JavaScript', () => {
    const html = read('index.html');
    expect(html).not.toMatch(/<(a|div)[^>]*data-filter-hidden/);
    expect((html.match(/href="\/apps\//g) ?? []).length).toBeGreaterThan(10);
  });

  it('never links to an app page that was not actually emitted', () => {
    const html = read('index.html');
    const hrefs = Array.from(html.matchAll(/href="\/apps\/([^"/]+)"/g)).map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const slug of hrefs) {
      expect(existsSync(dist(`apps/${slug}/index.html`)), `no dist page for /apps/${slug}`).toBe(true);
    }
  });
});

const frontmatter = (slug: string) =>
  matter(readFileSync(resolve(root, 'src/content/apps', `${slug}.md`), 'utf8')).data;
const visibleAppSlugs = appSlugs.filter((slug) => !frontmatter(slug).hidden);
const hiddenAppSlugs = appSlugs.filter((slug) => !visibleAppSlugs.includes(slug));
const aliasPairs = visibleAppSlugs.flatMap((slug) =>
  ((frontmatter(slug).aliases as string[] | undefined) ?? []).map((alias) => [alias, slug]),
);

// The site only ever links the full /apps/<slug> form, so these URLs stayed
// broken for as long as nobody typed one by hand. Both are the shapes a
// person reaches for from memory, and both used to land on the 404 page.
describe('URLs people type rather than click', () => {
  it('serves the /apps directory URL instead of 404ing', () => {
    expect(existsSync(dist('apps/index.html'))).toBe(true);
    expect(read('apps/index.html')).toContain('url=/');
  });

  it('redirects a bare app slug to its detail page', () => {
    expect(visibleAppSlugs.length).toBeGreaterThan(0);
    for (const slug of visibleAppSlugs) {
      expect(existsSync(dist(`${slug}/index.html`)), `no /${slug} redirect`).toBe(true);
      expect(read(`${slug}/index.html`)).toContain(`/apps/${slug}`);
    }
  });

  it('never redirects to an app page that was not emitted', () => {
    for (const slug of hiddenAppSlugs) {
      expect(existsSync(dist(`${slug}/index.html`)), `/${slug} redirects to a 404`).toBe(false);
    }
  });

  it('leaves the editorial pages themselves, not redirects to them', () => {
    expect(read('about/index.html')).toContain('axi-prose');
    expect(read('getting-started/index.html')).toContain('axi-prose');
  });

  // An app's slug is not always what people call it. The risk guide is "the
  // addon checker" to everyone who uses it, so that name is the one they type.
  it('redirects every name an app also goes by', () => {
    for (const [alias, slug] of aliasPairs) {
      expect(existsSync(dist(`${alias}/index.html`)), `no /${alias} redirect`).toBe(true);
      expect(read(`${alias}/index.html`)).toContain(`/apps/${slug}`);
    }
  });

  // A redirect stub IS dist/<name>/index.html, so the explicit-index form a
  // bookmark carries resolves without any extra work - as long as it stays true.
  it('serves the explicit /index.html form of a redirect', () => {
    for (const [alias] of aliasPairs) {
      expect(existsSync(dist(`${alias}/index.html`))).toBe(true);
    }
  });
});

// The addon checker is served as static files Astro copies rather than pages
// Astro renders, so nothing in the build would fail if the directory vanished.
// These assertions are the only thing standing between a bad move and a silent
// 404 on the app people actually use.
describe('the addon checker', () => {
  it('ships its pages', () => {
    for (const page of ['addon-checker/index.html', 'addon-checker/policy.html']) {
      expect(existsSync(dist(page)), `missing ${page}`).toBe(true);
    }
  });

  it('ships the data those pages fetch', () => {
    for (const file of ['catalog', 'conduct', 'overrides', 'policies']) {
      expect(existsSync(dist(`addon-checker/data/${file}.json`)), `missing ${file}.json`).toBe(true);
    }
  });

  // app.js fetches 'data/catalog.json' with no leading slash so the page works
  // from a subdirectory. An absolute path would resolve to the site root and
  // 404 - the exact bug the relative form was written to avoid.
  it('fetches its data by a relative path', () => {
    const app = readFileSync(resolve(root, 'public/addon-checker/app.js'), 'utf8');
    expect(app).toContain("fetch('data/catalog.json')");
    expect(app).not.toContain("fetch('/data/");
  });

  // The alias redirect is gone because the real page took its path. The
  // explicit-index form a bookmark carries has to keep resolving - and now it
  // resolves to the page itself rather than to a stub.
  it('answers the URL a bookmark carries', () => {
    const page = read('addon-checker/index.html');
    // A redirect stub is a <meta refresh> and nothing else, so asserting on the
    // page's own stylesheet and catalog mount tells the two apart on purpose
    // rather than by an accident of casing.
    expect(page).toContain('href="style.css"');
    expect(page).toContain('app.js');
    expect(page).not.toContain('http-equiv="refresh"');
  });
});
