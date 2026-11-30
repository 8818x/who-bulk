# who-bulk

A small static meme gallery. Each image is a variation of one base portrait, tagged by the folder it came from, and opened in a keyboard-navigable lightbox. The visual world is Cybercore: near-black ground, cyan rule, magenta secondary, monospace throughout.

No framework, no bundler at runtime. The page is `index.html` + `app.js` + `styles.css`; the only build step is an optional local script that turns source images into WebP and AVIF.

> **The images are someone else's artwork.** `sources/` is git-ignored and never published. Only the derivatives in `images/` are served, and they are re-hosted on jsDelivr rather than GitHub Pages.

**5 images · 1 tag (`sakon`) · one portrait marked as the base**

## Quick start

```bash
python -m http.server 8099
```

Open <http://127.0.0.1:8099>. There is nothing to install. The map-style CDN indirection degrades cleanly: when `site.json` is absent or has no `imageBase`, every path stays local, which is what you want in development.

## Adding an image

1. Drop the source file into `sources/<tag>/`. Supported: `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`.
2. Run the build:

```bash
node tools/build.mjs
```

3. Commit `images/`, `manifest.json` and `index.html` together. GitHub Pages redeploys on push.

The build needs `ffmpeg` and `ffprobe` on `PATH` — override with `FFMPEG=` and `FFPROBE=` if they live elsewhere. It is idempotent: running it twice on unchanged sources produces a byte-identical tree.

### What the build does

For every source, at two widths and two formats:

| Output | Width | Formats |
|---|---|---|
| `images/<tag>/<stem>.{avif,webp}` | 1400 px | AVIF CRF 32, WebP quality 82 |
| `images/<tag>/thumbs/<stem>.{avif,webp}` | 480 px | same |

It then rewrites `manifest.json` with each image's real intrinsic `w`/`h`, deletes derivative files whose source was renamed or removed, and injects the first four `<link rel="preload">` tags into `index.html` between the `<!-- preload:start -->` and `<!-- preload:end -->` markers.

### Marking the base portrait

The gallery pins one image first and badges it `base`. The build resolves it from, in order:

1. `base.txt` at the repo root, holding `<tag>/<stem>` (currently `sakon/primmie`)
2. `sources/<tag>/.base`, holding just `<stem>`
3. otherwise no base — the list is ordered by tag, then base first, then stem, all numerically

If neither marker can be read, the build does not fail; it simply has no base to pin.

## Commands

| Command | What it does |
|---|---|
| `python -m http.server 8099` | Serve the site locally |
| `node tools/build.mjs` | Convert sources, rewrite the manifest, refresh preloads |
| `FFMPEG=<path> node tools/build.mjs` | Use a specific ffmpeg binary |

## Architecture

```
index.html        page shell, the lightbox <dialog>, and the preload block
app.js            module: manifest fetch, filter buttons, gallery, lightbox, hash routing
styles.css        the whole visual system — Cybercore, hand-written
manifest.json     generated: every image's id, size, title, tags, and both file paths
site.json         generated-ish: the jsDelivr origin the images are served from
base.txt          which portrait the edits descend from
tools/build.mjs   the only build tool; ffmpeg wrapper + manifest writer
sources/          git-ignored original artwork
images/           published derivatives — AVIF + WebP, full and thumb
.github/workflows/pages.yml   deploy to GitHub Pages on push to main
```

**Requests per load:** `index.html`, `styles.css`, `app.js`, `manifest.json`, `site.json`, then one thumbnail per visible card (lazy below the fold) and one full-size pair when the lightbox opens. The first four thumbnails are preloaded, so the first screen has no waiting thumbnails.

### Why the images come from jsDelivr

`tools/build.mjs` writes relative paths (`images/sakon/primmie.avif`). `app.js` joins them onto `site.json`'s `imageBase` when that field exists. That indirection exists so the repository can stay small while the artwork is served from a CDN, and so the same tree works locally where `site.json` is not present. See [ADR-0002](docs/adr/0002-serve-images-from-jsdelivr.md).

`tools/build.mjs` also warns when `images/` exceeds a soft budget of 90 MB. That number is a warning threshold in the script, not a host limit.

## How the UI behaves

- **Filters** are derived from tags, not configured: one button per distinct folder name plus `All`, each with its image count.
- **The lightbox** is a native `<dialog>` opened with `showModal()`, so focus trapping and Escape come from the platform. Left and right arrow keys step through the filtered set and wrap at both ends.
- **Deep links** are hash routes: `#/<id>` opens that image. `history.replaceState` keeps stepping through the gallery from filling the back stack.
- **Layout shift** is prevented by skeleton cards that reserve the first row before `app.js` runs, and by writing each image's intrinsic `width`/`height` from the manifest.
- **`aria-live="polite"`** on the gallery announces filter changes.

## Adding tags and counts

A tag is a folder name under `sources/`. There is no tag registry — `renderFilters()` derives the set from the manifest at runtime, and the label is the folder name with a capitalised first letter. Adding `sources/yuzu/` and running the build is the entire process.

## Accessibility

Every card is a `<button>` whose `aria-label` is `Open <id>`. The lightbox is a native modal dialog with a labelled close/prev/next control set and an `aria-label` per control. Arrow keys and Escape are handled explicitly as well as by the platform. Image `alt` text falls back to the title, then the id.

## Browser support

The page ships AVIF with a WebP `<img>` fallback through `<picture>`, so a browser without AVIF still gets an image. `app.js` is an ES module.

## Contributing

`AGENTS.md` is not present in this repository, and there is no glossary yet. See [GLOSSARY.md](GLOSSARY.md) for the vocabulary this project actually uses — especially the distinction between **source**, **derivative**, **base** and **tag** — and [`docs/adr/`](docs/adr/README.md) for the decisions that constrain future work. Do not commit anything under `sources/`, and do not bypass `tools/build.mjs` to hand-edit `images/` or `manifest.json`: the build will overwrite both.
