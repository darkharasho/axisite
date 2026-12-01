# axi.wiki visual redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the homepage's banner + card grid with a hero, a suite map and an icon shelf; add AxiDPS and its plugins; shorten the editorial copy.

**Architecture:** A new `lane` frontmatter field drives both the map and the shelf through one grouping helper (`src/lib/lanes.ts`). Plugin data comes from the axidps-plugins registry's published `index.json` into a committed `data/plugins.json`, refreshed nightly like releases. The homepage becomes three Astro components (`Hero`, `SuiteMap`, `Shelf`); the existing filter script is retargeted from cards to tiles.

**Tech Stack:** Astro 5 (static), TypeScript, Zod, vitest, axi-design v1 from the CDN.

**Spec:** `docs/superpowers/specs/2026-11-30-axiwiki-visual-redesign-design.md`

## Global Constraints

- Static output only; GitHub Pages via the existing `pages.yml`.
- axi-design v1 from `https://darkharasho.github.io/axi-design/v1/axi.css`; never vendor it; no Tailwind.
- axi-design RULES apply: flat fills only, **no soft gradients on surfaces**, no colour at partial opacity, outlines + hard offset blocks instead of blur. The hero sky is therefore drawn as hard-stop flat bands, not a smooth gradient.
- Colour literals in CSS live only in one `:root` block per stylesheet (the accent `#b06bff` and the hero/glyph palette).
- Homepage copy is short and concrete. Banned words: "seamless", "powerful", "built for", "whether you're".
- The map, shelf and hero render fully without JS; JS only adds search filtering (and optional dragging).
- Adding an app costs one file plus an optional icon.
- `npm test` (already capped at 2 workers). Never run vitest without the cap.
- The owner's real name never appears in the repo, commits or PR text; use `darkharasho`.

## Review Focus

- An app with no `icon` and no `color` must still get a readable, stable glyph tile (same colour every build) — Task 1 tests `glyphColor` determinism.
- A failed registry fetch must keep the committed `data/plugins.json`, never blank it — Task 2 tests `mergePlugins`/failure path.
- A plugin with no thumbnail renders a glyph tile, not a broken `<img>` — Task 5 build test.
- Hidden apps never appear on the map or shelf and are never linked — Task 4/5 build tests.
- An empty `data/releases.json` shows "No releases yet." in the Releases window instead of an empty box — Task 3 build test (via the component's empty branch, exercised with a unit test on `feedItems`).

---

### Task 1: Lanes, glyph colours and the AxiDPS entry

**Files:**
- Create: `src/lib/lanes.ts`
- Modify: `src/lib/schema.ts` (add `lane`, `color`)
- Modify: every file in `src/content/apps/*.md` (add `lane:` per the table below; adjust `featured`)
- Create: `src/content/apps/axidps.md`, `public/icons/axidps.png` (copy of `~/Documents/GitHub/axidps/packaging/icon.png`, 256×256)
- Test: `tests/lanes.test.ts`, `tests/schema.test.ts`, `tests/content.test.ts`

**Interfaces:**
- Produces:
  - `LANES = ['suite','in-game','beside','discord','guild'] as const`; `type Lane`
  - `LANE_META: Record<Lane, { label: string; order: number }>` — labels: suite "Start with", in-game "In game", beside "Beside the game", discord "Discord", guild "Guild & builds"
  - `REFERENCE = { key: 'reference', label: 'Reference' }`
  - `groupByLane<T extends { id: string; data: { lane?: Lane; hidden: boolean; name: string } }>(apps: T[]): { key: Lane | 'reference'; label: string; items: T[] }[]` — drops hidden apps, orders groups by `LANE_META.order` then reference last, items sorted by name, omits empty groups.
  - `MAP_LANES: Lane[] = ['in-game','beside','discord','guild']` (map excludes suite)
  - `GLYPH_PALETTE: string[]` — CSS var names `var(--site-glyph-1)` … `var(--site-glyph-6)`
  - `glyphColor(id: string, color?: string): string` — returns `color` if set, else `GLYPH_PALETTE[hash(id) % 6]` (any stable string hash, e.g. sum of char codes).
  - `glyph(name: string): string` — strip a leading `/^(axi|arcdps[ _-]?)/i`, take the first letter, uppercase; if nothing is left, the name's first letter. `'AxiRoster'`→`'R'`, `'AxiDPS'`→`'D'`, `'Player outline'`→`'P'`.

Lane table (spec "Map" section):

| lane | apps |
|---|---|
| suite | axiom |
| in-game | axidps, arcdps-axipulse, arcdps-player-outline, arcdps-team-breakdown (stays hidden) |
| beside | axipulse, axilog, axistream |
| discord | axibridge, axivale, axitools |
| guild | axiroster, axiforge, axicode, axiam |
| (none) | arcdps-wiki, axi-design, gw2-addon-risk-guide |

`featured: true` only on axidps; remove it from axibridge, axiom, axipulse.

- [ ] **Step 1: Write failing tests**

`tests/lanes.test.ts`:
```ts
it('groups by lane in order, reference last, hidden dropped, names sorted', () => {
  const a = (id, lane, hidden = false) => ({ id, data: { name: id, lane, hidden } });
  const g = groupByLane([a('b', 'discord'), a('a', 'discord'), a('x', 'in-game', true), a('r', undefined), a('o', 'suite')]);
  expect(g.map((x) => x.key)).toEqual(['suite', 'discord', 'reference']);
  expect(g[1].items.map((i) => i.id)).toEqual(['a', 'b']);
});
it('glyphColor is stable and honours an explicit colour', () => {
  expect(glyphColor('axiroster')).toBe(glyphColor('axiroster'));
  expect(GLYPH_PALETTE).toContain(glyphColor('axiroster'));
  expect(glyphColor('x', '#123456')).toBe('#123456');
});
it('glyph skips the Axi / arcdps prefix', () => {
  expect(glyph('AxiRoster')).toBe('R');
  expect(glyph('arcdps_axipulse')).toBe('A');
  expect(glyph('Player outline')).toBe('P');
  expect(glyph('Axi')).toBe('A');
});
```
`tests/schema.test.ts`: `lane: 'nowhere'` fails to parse; `color: 'red'` fails (`/^#[0-9a-f]{6}$/i`); both optional.
`tests/content.test.ts`: inventory count 17 → 18; "features exactly three apps" → `features exactly one app, AxiDPS`; add `every visible app except reference sites has a lane` (reference slugs: arcdps-wiki, axi-design, gw2-addon-risk-guide).

- [ ] **Step 2: Run `npm test -- tests/lanes.test.ts tests/schema.test.ts tests/content.test.ts`** — expect FAIL (module missing, count 17).
- [ ] **Step 3: Implement `src/lib/lanes.ts`, extend `appSchema`, add lanes/featured to entries, add `axidps.md` + icon.**

`axidps.md` frontmatter exactly as the spec's "Data changes" lists (name AxiDPS, tagline "A DPS meter and squad overlays for GW2, with plugins.", category combat-logs, status stable, repo darkharasho/axidps, site https://dps.axi.link, platforms [windows, linux], icon axidps.png, lane in-game, featured true). Body: 2–3 short plain sentences (what it shows, that it runs in-game over GW2, that plugins add windows), > 40 chars.

- [ ] **Step 4: Run the same tests** — PASS.
- [ ] **Step 5: Commit** `feat: lanes for map/shelf, AxiDPS entry`

---

### Task 2: Plugin data from the registry

**Files:**
- Create: `scripts/build-plugins.mjs`, `data/plugins.json`, `src/lib/plugins.ts`
- Modify: `package.json` (`build`: `node scripts/build-releases.mjs && node scripts/build-plugins.mjs && astro build`), `.github/workflows/refresh-releases.yml` (run it, include `data/plugins.json` in the diff check and `git add`; commit message `chore: refresh release and plugin data`)
- Test: `tests/plugins.test.ts`

**Interfaces:**
- Produces:
  - `type PluginInfo = { id: string; name: string; author: string; description: string; repo: string; thumbnail?: string; version?: string }`
  - `build-plugins.mjs` exports `INDEX_URL = 'https://github.com/darkharasho/axidps-plugins/releases/download/index/index.json'`, `normalizePlugins(index: unknown[]): PluginInfo[]` (latest version = last entry of `versions` by array order → its `version`; `thumbnail` passed through only if it's an absolute https URL; sorted by name), `fetchPlugins({ fetchImpl = fetch }): Promise<PluginInfo[] | null>` (null on any non-ok/throw).
  - main: on null, keep the existing file and warn `[plugins] kept committed data`; never write an empty array over a non-empty file.
  - `src/lib/plugins.ts`: `loadPlugins(): PluginInfo[]` (imports `data/plugins.json`).

- [ ] **Step 1: Write failing tests** — `normalizePlugins` on a fixture with two plugins (one with thumbnail `https://…/thumb.png` and versions `[0.1.0, 0.1.7]`, one with thumbnail `media/x.png`): expect version `'0.1.7'`, relative thumbnail dropped, sorted by name. `fetchPlugins` with a 404 `fetchImpl` → `null`. `fetchPlugins` with a throwing `fetchImpl` → `null`.
- [ ] **Step 2: Run `npm test -- tests/plugins.test.ts`** — FAIL.
- [ ] **Step 3: Implement the script and lib; run `node scripts/build-plugins.mjs` once to produce the committed `data/plugins.json`** (expect 6 plugins today).
- [ ] **Step 4: Run tests** — PASS; `jq length data/plugins.json` → 6.
- [ ] **Step 5: Commit** `feat: plugin data from the axidps registry`

---

### Task 3: Hero

**Files:**
- Create: `src/components/Hero.astro`, `src/styles/home.css` (imported by `index.astro` only)
- Modify: `src/lib/releases.ts` (add `feedItems`)
- Test: `tests/releases.test.ts`, `tests/build.test.ts`

**Interfaces:**
- Consumes: `recentReleases` (existing), apps collection.
- Produces: `feedItems(map: ReleaseMap, apps: { id: string; data: { repo?: string; name: string; hidden: boolean } }[], limit = 4, now?: Date): { name: string; tag: string; when: string; href?: string }[]` — moves the `byRepo` logic out of `index.astro` unchanged (unknown repo → repo short name; hidden app → no href).
- `<Hero />` takes no props; reads collection + releases itself.

Content:
- Headline: `Tools for Guild Wars 2 players.` Button: `Get AxiOM` → `/apps/axiom/` (axi button class, accent).
- Windows (each an `axi-panel`-style ink box with a title bar): **DPS** (5 decorative bars in the five axi inks, `aria-hidden="true"`), **Releases** (`data-window="releases"`, the `feedItems` list; empty → `<p>No releases yet.</p>`), **Squad** (decorative, `aria-hidden`).
- Sky: 4–5 hard-stop bands (`linear-gradient` with coincident stops only, so no soft transition), a few square "stars", and an inline-SVG castle silhouette in a flat dark fill along the bottom. Palette as `--site-sky-1..5`, `--site-castle` in `home.css`'s `:root`.
- ≤ 720px: DPS and Squad hidden; Releases flows under the headline.

- [ ] **Step 1: Failing tests** — `feedItems({}, [])` → `[]`; `feedItems` maps a known repo to its app name with href `/apps/<id>`, a hidden app to no href. build test: `index.html` contains `data-window="releases"` and `Get AxiOM`; no `site-banner` class remains.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** `feedItems`, `Hero.astro`, hero CSS; mount `<Hero />` at the top of `index.astro`, removing the old banner + feed markup.
- [ ] **Step 4: Run `npm test`** — PASS except the card-grid tests Task 5 rewrites (note any others).
- [ ] **Step 5: Commit** `feat: hero with release window`

---

### Task 4: Suite map

**Files:**
- Create: `src/components/SuiteMap.astro`
- Modify: `src/pages/index.astro`, `src/styles/home.css`
- Test: `tests/build.test.ts`

**Interfaces:**
- Consumes: `groupByLane`, `MAP_LANES`, `LANE_META`, `glyph`, `glyphColor`, `loadPlugins`.
- Produces: markup `<section data-section="map">` with one `<div data-lane="<lane>">` per `MAP_LANES` entry that has items; each app box `<a class="site-node" href="/apps/<id>/">` (accent fill if `featured`); arrows between lanes with labels in order: `combat logs`, `reports`, `` (bare arrow); AxiDPS box carries `<a class="axi-chip" href="#plugins">+{n} plugins</a>` where n = `loadPlugins().length` (omit when 0); footer box `Installs all of it:` + AxiOM icon/name linking `/apps/axiom/`.
- Headline: `From your fight to your Discord.`

- [ ] **Step 1: Failing build tests** — `index.html` has `data-section="map"`, `data-lane="in-game"` before `data-lane="discord"`; contains `+6 plugins` (compute expected from `data/plugins.json` length); no `href="/apps/arcdps-team-breakdown` anywhere; `href="/apps/arcdps-wiki` does not appear inside the map section (slice HTML between `data-section="map"` and the next `data-section=`).
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** and place after `<Hero />`.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat: suite map`

---

### Task 5: Shelf, plugins row and filter

**Files:**
- Create: `src/components/Shelf.astro`, `src/components/Tile.astro`
- Modify: `src/pages/index.astro` (remove "Start here" + category sections; homepage no longer imports `AppCard`), `src/scripts/filter.client.ts`, `src/styles/home.css`, `src/styles/site.css` (delete now-unused banner/feed/section rules), `tests/build.test.ts`
- Test: `tests/build.test.ts`, `tests/filter.test.ts` (unchanged `matches` contract)

**Interfaces:**
- Consumes: `groupByLane`, `LANE_META`, `REFERENCE`, `glyph`, `glyphColor`, `loadPlugins`, `PluginInfo`.
- Produces:
  - `<Tile name href? icon? glyphText glyphColor tagline lane slug? beta? author? />` → `<a class="site-tile" data-slug=… data-category=<lane|plugins|reference> data-search="<name tagline lowercased>" title=<tagline>>` with `<img>` (icon/thumbnail, `alt=""`, `loading="lazy"`) **or** a `<span class="site-tile__glyph" style="background: <glyphColor>">` — never an `<img>` without a src; a small beta dot when status is beta; author line only when `author !== 'darkharasho'`.
  - Shelf order: lane groups from `groupByLane` with the `plugins` group (`id="plugins"`, label `AxiDPS plugins`) inserted right after `in-game`; reference last. Each group is `<section data-section=<key>>`. Plugin tiles link to `https://github.com/<repo>`; `data-slug` = plugin id.
  - Filter: pills become the shelf groups (labels from the rendered section headings, read from the DOM so plugins/reference are included); `matches()` unchanged; status text `N of M shown`.

- [ ] **Step 1: Rewrite failing build tests** — replace the card tests with:
  - one `data-slug` tile per *visible* app + one per plugin (`visible + plugins.length`);
  - every tile has `data-category` and `data-search`;
  - `data-section="plugins"` comes right after `data-section="in-game"`, and `data-section="reference"` is last;
  - no hidden app slug appears as `data-slug`;
  - no `<img` with empty or missing `src`; a plugin without thumbnail renders `site-tile__glyph` (assert by counting glyph spans ≥ plugins without thumbnail);
  - keep the progressive-enhancement and "never links to a page not emitted" tests as they are;
  - replace `uses no colour literal outside the accent` with: hex literals in `site.css` and `home.css` appear only inside each file's first `:root { … }` block.
- [ ] **Step 2: Run `npm test`** — FAIL on the new assertions.
- [ ] **Step 3: Implement** Tile, Shelf, filter retarget; delete dead CSS; keep the filter mount above the shelf.
- [ ] **Step 4: Run `npm test`** — all PASS.
- [ ] **Step 5: Commit** `feat: icon shelf with AxiDPS plugins`

---

### Task 6: AxiDPS plugins strip on its detail page

**Files:**
- Modify: `src/pages/apps/[slug].astro`, `src/styles/site.css`
- Test: `tests/build.test.ts`

**Interfaces:**
- Consumes: `loadPlugins`, `Tile` (reuse it for the strip).
- Produces: on `apps/axidps/index.html` only, `<section data-section="plugins">` heading `Plugins` with one tile per plugin.

- [ ] **Step 1: Failing test** — `apps/axidps/index.html` contains `data-section="plugins"` and every plugin name; `apps/axiom/index.html` does not contain `data-section="plugins"`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (render when `entry.id === 'axidps'`). **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat: plugins on the AxiDPS page`

---

### Task 7: Copy

**Files:**
- Modify: `src/content/pages/about.md`, `src/content/pages/getting-started.md`
- Test: `tests/content.test.ts`

- [ ] **Step 1: Failing test** — each editorial body is ≤ 1200 characters and contains none of the banned words (Global Constraints) nor "the practical path"; getting-started links `/apps/axidps/` and `/apps/axiom/`.
- [ ] **Step 2: Run** — FAIL (about.md is ~2000 chars).
- [ ] **Step 3: Rewrite.** About: what axi is in 2–3 short paragraphs (tools for GW2, mostly built on arcdps; AxiOM installs them; this site lists them). Getting started: install AxiOM, then a 4-line "if you…" list (WvW fights → AxiDPS, AxiBridge; your own numbers → AxiPulse; a guild → AxiRoster, Vale; streaming → AxiStream). Keep frontmatter titles; shorten descriptions.
- [ ] **Step 4: Run** — PASS. **Step 5: Commit** `docs: shorter about and getting-started`

---

### Task 8: Visual check and PR

- [ ] **Step 1:** `npm run build && npx astro preview --port 4329` (background).
- [ ] **Step 2:** Screenshot `/` at 1440px and 390px wide, `/apps/axidps/` at 1440px. Check: sky has no soft gradient, windows don't overlap the headline, map lanes fit without horizontal scroll at 390px (they wrap), tiles align, search filters tiles and hides empty groups.
- [ ] **Step 3:** Fix what the screenshots show; rerun `npm test`.
- [ ] **Step 4:** Grep the diff and commit messages for the owner's real name → nothing. Push `feat/visual-redesign`, open PR, watch CI.
