# Glossary

The words this project actually uses, taken from `index.html`, `app.js`, `styles.css`, `tools/build.mjs` and `manifest.json`. Use these terms. Where the prose and the code disagree, see [Known mismatches](#known-mismatches).

Code is cited by function or constant name rather than by line number, because `app.js` and `tools/build.mjs` change; line numbers appear only for files that rarely move.

## The images

| Term | Means | Where |
|---|---|---|
| **source** | The original artwork file, in `sources/<tag>/`. Never published, never tracked by git — `.gitignore` excludes `sources/` entirely. | `collect()` in `tools/build.mjs`; `sourceRoot` |
| **derivative** | A file the build produced from a source. Published and tracked. | `convert()`, `images/` |
| **full** | The 1400 px derivative, shown in the lightbox. | `sizes` in `tools/build.mjs` (`{ key: 'full', width: 1400 }`); `item.full` |
| **thumb** | The 480 px derivative, shown in the gallery grid. | `sizes` (`{ key: 'thumb', width: 480 }`); `item.thumb` |
| **format** | One encoded file type. There are exactly two, always written together: `webp` (fallback) and `avif` (preferred). | `formats` in `tools/build.mjs`; the `<picture><source type="image/avif">` in `picture()` |
| **stem** | A source file's name without its extension. It becomes the image's id suffix and its title. | `row.stem`; the title is `stem` with a capitalised first letter |
| **tag** | A folder name under `sources/`. There is no registry: tags are derived from folder names, and the filter row is built from them at runtime. | `tags: [row.base]` in the manifest; `renderFilters()` |
| **base** | The one portrait every edit descends from. It is pinned first in the gallery and wears a `base` badge. | `base.txt` at the repo root; the optional `sources/<tag>/.base`; `row.isBase`; the `.base-badge` span in `renderGallery()` |
| **item** | One entry in `manifest.json`: an id, intrinsic `w`/`h`, a title, its tags, and the four derivative paths. The unit the page renders. | `manifest.items`; `app.js` `items`, `visible` |
| **id** | `<tag>/<stem>`, e.g. `sakon/primmie`. It is both the manifest key and the hash route. | `id` in `items.push()`; `#/<id>` |
| **manifest** | `manifest.json`. Generated, never hand-edited — the build overwrites it. | `writeFileSync(manifestPath, …)` |
| **imageBase** | The absolute CDN origin prefixed onto every derivative path. Empty or absent means paths stay local. | `site.json`; `asset()` in `app.js`; `url()` in `injectPreloads()` |
| **soft budget** | 90 MB. The build warns above it and does not fail. It is the script's own threshold, not a host limit. | `budget` in `tools/build.mjs` |

**Avoid:** "photo" or "picture" for the record (say item); "asset" for a derivative (the code says derivative/full/thumb); "album" or "collection" for a tag.

## The page

| Term | Means | Where |
|---|---|---|
| **gallery** | The grid of cards. Also the `#gallery` element and the `aria-live` region. | `#gallery` in `index.html`; `renderGallery()` |
| **card** | One clickable `<button>` in the gallery, wrapping a thumb. | `card` in `renderGallery()`; `.card` in `styles.css` |
| **skeleton** | A placeholder card that reserves the first row before `app.js` runs, so the footer does not jump. Four of them, static in the markup. | `.card-skeleton` in `index.html`; `.card-skeleton` in `styles.css` |
| **filter** | A tag button in the header. `All` plus one per tag, each carrying its count. | `renderFilters()`, `filterButton()`, `applyFilter()`; `.filter` |
| **visible** | The currently filtered subset. Every navigation and the lightbox act on `visible`, not on all items. | `visible` in `app.js` |
| **lightbox** | The full-size viewer: a native `<dialog>` opened with `showModal()`. | `#lightbox` in `index.html`; `open()`, `showCurrent()` |
| **viewer** | The two elements inside the lightbox that swap per image — the AVIF `<source>` and the `<img>` fallback. | `#viewer-source`, `#viewer-image`; `viewerCaption` |
| **preload block** | The generated `<link rel="preload">` tags for the first four thumbnails, written between two HTML comments. | `<!-- preload:start -->` / `<!-- preload:end -->`; `injectPreloads()`; `PRELOADS = 4` |
| **hash route** | `#/<id>`. Opening an image writes it; closing clears it; stepping between images uses `replaceState` so the back button leaves the gallery rather than walking it. | `open()`, `step()`, `close()`, `syncFromHash()` |

**Avoid:** "modal" for the lightbox unless discussing the platform primitive (the element is a `<dialog>`); "slider" or "carousel" (it steps, it does not auto-advance).

## The visual world

| Term | Means | Where |
|---|---|---|
| **Cybercore** | The design world: near-black ground `#05060a`, cyan `#00e5ff` as the one accent, magenta `#ff2fb9` as secondary, monospace throughout. | `:root` tokens in `styles.css`; the file's first comment |
| **scanlines** | The repeating horizontal stripes drawn over the page by `body::before`, at `mix-blend-mode: multiply`, never taking a click. | `body::before` in `styles.css` |
| **accent** | Cyan. Marks state and action, never a large fill. | `--accent`, `--accent-ink` |
| **panel** | A translucent surface — the sticky header and the lightbox chrome. | `--panel` |
| **deepseek mark** | The logo glyph in the footer, drawn inline as an SVG. It is a mark, not interface copy. | `.deepseek-mark` in `index.html` |

**Avoid:** "neon theme" or "dark mode" (there is one mode; the world is Cybercore); "purple" for the magenta secondary.

## Known mismatches

Places where prose and code disagree. None of these was corrected here beyond what is stated.

1. **`manifest.json` is committed but generated.** Its header carries no warning, and `README.md` says not to hand-edit it. A reader who edits it directly will be overwritten by the next build. The build now refuses to run at all when `sources/` is missing, so a fresh clone cannot accidentally erase it — but a build that *does* run still overwrites every field.

2. **`site.json` is committed, so the CDN is baked into every build.** `asset()` in `app.js` prefixes `imageBase` onto paths that `manifest.json` already stores as relative. Locally, `site.json` still points at jsDelivr, so a local server serves images from the CDN, not from disk, unless that file is edited. The README's claim that local development stays local applies only when `site.json` is absent or empty.

3. **The build's own fallback order is undocumented in the code.** `collect()` prefers `base.txt` over `sources/<tag>/.base`, but nothing in the script says which wins if both exist and disagree. The README states the order; the code does not enforce a conflict.

4. **Alt text and `aria-label` differ in kind.** A card's `aria-label` is `Open <id>`, which names the route, not the artwork; the `<img>` alt is the human title. A screen reader user hears the id when moving between cards and the title only after the image is announced.

5. **The full derivative is 1400 px and the thumb is 480 px, fixed.** There is no width-negotiating `srcset` — the only `srcset` in the code is the two-element AVIF `source`, which selects a *format*, not a size. So a phone downloads the same 1400 px file a desktop does when the lightbox opens. That is a deliberate simplicity trade in a five-image gallery rather than an oversight, but it is not written down anywhere in the code.

6. **`base.txt` names `sakon/primmie`, but `primmie` is a `.jpg` source while its four siblings are `.png`.** Nothing depends on that, but a reader assuming uniform source formats will be wrong.

7. **The footer reads "Deepseek V4.1 Flash 1017 & Unemployed".** It is owner copy in a joke register; it is not a build stamp and does not track the model version.

8. **`tools/build.mjs` prints `Wrote N entries to manifest.json` but does not verify the written file parses.** A malformed write would surface only when the page loads.
