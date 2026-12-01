import { matches } from '../lib/filter';

// Only the shelf is filtered. The hero and the map stay put whatever is typed.
const mount = document.querySelector<HTMLElement>('[data-filter-mount]');
const shelf = document.querySelector<HTMLElement>('[data-shelf]');
if (mount && shelf) {
  const tiles = Array.from(shelf.querySelectorAll<HTMLElement>('[data-slug]'));
  const sections = Array.from(shelf.querySelectorAll<HTMLElement>('[data-section]'));
  const empty = shelf.querySelector<HTMLElement>('[data-filter-empty]');
  let active: string | null = null;

  mount.innerHTML = `
    <div class="axi-toolbar">
      <div class="axi-search" style="flex: 1 1 240px; min-width: 200px">
        <span class="axi-search__icon" aria-hidden="true">&#8981;</span>
        <label class="axi-sr-only" for="app-search">Search apps</label>
        <input class="axi-input" id="app-search" type="search" placeholder="Search the suite&hellip;" />
      </div>
      <div class="axi-row" style="--axi-row-gap: 6px" data-pills role="group" aria-label="Filter by group"></div>
      <p class="axi-card__kind" style="margin: 0 0 0 auto" data-filter-status aria-live="polite"></p>
    </div>`;

  const input = mount.querySelector<HTMLInputElement>('#app-search')!;
  const pills = mount.querySelector<HTMLElement>('[data-pills]')!;
  const status = mount.querySelector<HTMLElement>('[data-filter-status]')!;

  // Pills mirror the groups actually on the page, plugins and reference included.
  for (const section of sections) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'axi-pill';
    pill.textContent = section.dataset.label ?? section.dataset.section ?? '';
    pill.dataset.category = section.dataset.section;
    pill.setAttribute('aria-pressed', 'false');
    pills.append(pill);
  }

  function apply() {
    let shown = 0;
    for (const tile of tiles) {
      const hit = matches(
        { search: tile.dataset.search ?? '', category: tile.dataset.category ?? '' },
        input.value,
        active,
      );
      tile.toggleAttribute('data-filter-hidden', !hit);
      if (hit) shown += 1;
    }
    // A group with nothing left in it is noise, so it goes too.
    for (const section of sections) {
      const left = section.querySelectorAll('[data-slug]:not([data-filter-hidden])').length;
      section.toggleAttribute('data-filter-hidden', left === 0);
    }
    if (empty) empty.hidden = shown !== 0;
    status.textContent = shown === 0 ? 'Nothing matches that' : `${shown} of ${tiles.length} shown`;
  }

  input.addEventListener('input', apply);
  pills.addEventListener('click', (event) => {
    const pill = (event.target as HTMLElement).closest<HTMLElement>('[data-category]');
    if (!pill) return;
    active = active === pill.dataset.category ? null : (pill.dataset.category ?? null);
    for (const p of pills.querySelectorAll<HTMLElement>('[data-category]')) {
      p.setAttribute('aria-pressed', String(p.dataset.category === active));
    }
    apply();
  });

  apply();
}
