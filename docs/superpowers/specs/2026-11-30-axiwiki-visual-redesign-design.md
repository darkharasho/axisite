# axi.wiki visual redesign

Date: 2026-11-30. Builds on `2026-09-20-axiwiki-design.md`; everything there still holds unless this doc says otherwise.

## Why

The owner's complaint about axi.wiki today is the layout and the lack of visuals: a flat banner, a text list of releases and seventeen identical text cards with chips. It reads as generated. It is also out of date: AxiDPS, the newest and most active app, isn't listed, nor are its plugins.

Success: someone landing on axi.wiki sees pictures before words, can find an app in a glance, understands how the apps relate, and sees AxiDPS and its plugins.

## Goals

- A visual homepage built from three parts, top to bottom:
  1. **Hero** (from mockup A): night-sky scene with a castle silhouette and mock overlay windows floating over it, in the style of dps.axi.link.
  2. **Map** (from mockup C): a drawn map of how the apps fit together, from the fight to Discord.
  3. **Shelf** (from mockup B): every app as a big icon tile, grouped by where you use it.
- AxiDPS in the catalog, with its plugins shown.
- AxiDPS releases in the release feed.
- Shorter, plainer About and Getting started copy.

## Non-goals

- No change to app detail pages beyond what new data needs (AxiDPS plugins strip). They can be restyled later.
- No change to the addon checker (`public/addon-checker`).
- Not a docs host; still no Tailwind; still axi-design v1 from the CDN.

## Anti-goals

- Paragraphs of marketing copy. Every line on the homepage should be short and concrete. No "seamless", "powerful", "built for", "whether you're…".
- A page that only works with JS. The hero windows, map and shelf are static HTML/CSS; JS only adds search filtering and optional hero dragging.
- Adding an app costing more than one file plus an optional icon.

## Approaches considered

- **A · Showcase**: hero + one big screenshot row per app. Most visual, but half the apps have no screenshots.
- **B · Launcher shelf**: featured banner + icon grid. Fast to scan, says little per app.
- **C · Map**: a diagram of the suite. Explains relationships, weaker as a showcase.

**Picked by the owner:** A's hero, B's shelf, C's map. Mockup: `axidps/.sai/wiki-directions.html` (local only).

## Design

### Hero

- Full-width panel, ~420px tall on desktop. Gradient night sky (navy → violet → dusky red) with a flat dark castle silhouette along the bottom, drawn in CSS or inline SVG. Reuse the look of dps.axi.link's hero (`axidps/site/src/index.html`, `scene.js`, `site.css`) but not its code wholesale; a static version is enough.
- Left: one short headline (e.g. "Tools for Guild Wars 2 players.") and a single primary button "Get AxiOM" → `/apps/axiom/`. No paragraph.
- Right: two or three mock overlay windows in the axi ink style:
  - a **DPS** window with coloured bars (decorative),
  - a **Releases** window that *is* the release feed: the 4 most recent releases (app name, tag, "2 days ago"), linking to the app. This replaces the current "Fresh releases" panel.
  - optionally a small **Squad** window (decorative).
- Windows may be draggable with a few lines of JS (progressive enhancement); without JS they sit where CSS puts them. On narrow screens the decorative windows hide and the Releases window drops below the headline.

### Map

- Headline: "From your fight to your Discord." (or similar, short).
- Rows ("lanes"), top to bottom, with a small label on the left and arrows between rows labelled with what flows ("combat logs", "reports"):
  - **In game**: AxiDPS (highlighted in accent, with a small "+N plugins" chip linking to the plugins shelf group), player outline, arcdps_axipulse, …
  - **Beside the game**: AxiPulse, AxiLog, AxiStream…
  - **Discord**: AxiBridge, Vale, AxiTools
  - **Guild & builds**: AxiRoster, AxiForge, AxiCode, AxiAM
- Each box is an app's icon (if any) + name, linking to its page.
- A footer box: "Installs all of it: AxiOM".
- Reference sites (arcdps wiki, addon risk guide, axi-design) are not on the map; they appear in the shelf only.
- Hidden apps (`hidden: true`, e.g. the old arcdps team-breakdown) appear on neither map nor shelf. Plugins are never map boxes; they're covered by the AxiDPS chip and the plugins shelf group.
- The highlighted box is any app with `featured: true` on the map. Set `featured: true` on AxiDPS only and remove it from AxiBridge, AxiPulse and AxiOM (AxiOM is promoted by the hero button and map footer instead). *(Builder's call, approved with this doc.)*
- Plain HTML/CSS (flex rows, CSS arrows). No diagram library.

### Shelf

- Search box (the existing filter, kept) above the shelf.
- Groups use the same lanes as the map, plus a final **Reference** group for apps with no lane. AxiOM is the exception: its tile comes first, alone in a **Start with** group above the lanes (lane value `suite`, so the enum is `suite | in-game | beside | discord | guild`). Group heading is a small uppercase label.
- Each tile: square, big icon (54–64px) or a coloured letter glyph when there's no icon, name under it, and a small status dot for beta. Hover shows the tagline (title attribute plus a CSS tooltip). Click → app page.
- An **AxiDPS plugins** group sits directly after "In game": one tile per plugin from the registry, using the registry thumbnail, linking to the plugin's repo.
- The current per-category sections, "Start here" section and AppCard grid on the homepage go away. `featured` stays in the schema but the homepage only uses it to pick the highlighted map box(es).

### Data changes

- **Schema**: add optional `lane: suite | in-game | beside | discord | guild` to apps (only AxiOM uses `suite`; the map ignores it). Map and shelf both group by it; apps without a lane go to Reference. Category stays (detail pages and filter still use it).
- **Glyph colour**: add optional `color` (hex) for letter-glyph tiles; if absent, pick deterministically from a fixed palette by app id.
- **AxiDPS entry**: `src/content/apps/axidps.md` — name AxiDPS, tagline "A DPS meter and squad overlays for GW2, with plugins.", category combat-logs, status stable, repo `darkharasho/axidps`, site `https://dps.axi.link`, platforms windows + linux, lane in-game, featured. Icon from the axidps repo's app icon. Adding it puts AxiDPS in the release feed automatically (`build-releases.mjs` reads `repo:`).
- **Plugins data**: new `scripts/build-plugins.mjs` downloads the registry's published `index.json` (asset of the `index` release on `darkharasho/axidps-plugins`; fields: id, name, author, description, repo, thumbnail (full URL), screenshots, versions) and writes `data/plugins.json` with id, name, author, description, repo, thumbnail, latest version. Don't read `plugins/*.json` in the repo: it lacks names and its version lists go stale. List every plugin in the index; show the author under the name only when it isn't darkharasho. Run it in `refresh-releases.yml` alongside releases, and keep a committed copy so builds work offline. A missing thumbnail falls back to a glyph tile.
- **AxiDPS detail page**: shows a plugins strip (thumbnail cards) from the same data.

### Copy

- Rewrite `about.md` and `getting-started.md` to roughly a third of their length: short sentences, no lists of category descriptions, no "the practical path is". Getting started becomes: install AxiOM, then a short "if you play WvW / run a guild / stream" list with links, now including AxiDPS.
- Homepage copy is limited to the hero headline, map headline/labels and shelf group labels.

### Styling

- Keep axi-design v1 tokens and ink borders. New CSS goes in `src/styles/site.css`, replacing the banner/feed/card rules that are no longer used. If it grows past ~600 lines, split into `site.css` + `home.css`; that's the builder's call.

## Constraints

- Static Astro output, GitHub Pages, existing workflows.
- Tests run with at most 2 workers (`npm test` already sets it).
- The owner's real name must not appear anywhere in the repo or commits.

## Left to the builder

- Exact hero gradient, silhouette shape and window positions; matching dps.axi.link closely is fine.
- Exact lane assignment for each existing app (use the map above as the guide).
- Tile sizes and breakpoints.
- Whether hero dragging ships at all.
- Test updates: keep the existing build/content/schema tests passing and add tests for the new schema fields, plugins data script and lane grouping.
