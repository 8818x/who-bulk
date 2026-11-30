# ADR-0001: Derivatives are built locally at author time, not on request

## Status

Accepted.

## Date

2026-11-30

## Context

The gallery shows one base portrait and four edits of it. Each has to reach a visitor as both a 1400 px full image and a 480 px thumbnail, in two encoded formats. The site is hosted on GitHub Pages, which serves static files only — there is no server, no function runtime and no image-resizing endpoint.

Three constraints shaped the decision:

- **GitHub Pages cannot resize.** Whatever is committed is what is served, byte for byte.
- **The author has ffmpeg locally.** The build calls it through `spawnSync`, so the toolchain cost is one dependency on the author's machine, not on the visitor's.
- **The gallery is small and changes rarely.** Five images today. Regenerating everything takes seconds.

## Decision

Generate all derivatives ahead of time with `tools/build.mjs`, a standalone Node script committed to the repository. It reads `sources/<tag>/`, writes `images/<tag>/` and `images/<tag>/thumbs/`, rewrites `manifest.json`, and injects the thumbnail preloads into `index.html`.

The script is the only build step. It does not run in CI, and Pages does not need it: the workflow uploads the repository as-is with `actions/upload-pages-artifact`.

## Alternatives Considered

### Resize on request at the edge
An image CDN that accepts a width parameter (Cloudflare Images, Imgix, Cloudinary) would size each file on demand and remove the build step entirely. Rejected because it introduces an account, a bill and a third party between the visitor and the artwork, for a five-image gallery. It also breaks local development unless the CDN is online.

### Resize in CI, on push
A GitHub Actions job could run `tools/build.mjs` and commit the results, or upload the generated tree directly. Rejected because the derivatives would then exist only in CI's artifact and not in the repository, so a clone would not be a working site; and because a bot commit per push makes the history unreadable for a one-person project.

### Ship one size and let CSS or the browser scale
This is the cheapest option and needs no build at all. Rejected: a 480 px thumb stretched to a desktop grid looks soft, and a 1400 px full image is wasteful on the grid where 480 is enough. The build exists specifically to write two real sizes.

### Ship WebP only
Simpler — one format, one encoder flag. Rejected on measurement: AVIF is roughly 35% smaller at the same visual size, and the repository currently holds both so a browser can pick. See [ADR-0003](0003-avif-with-webp-fallback.md).

## Consequences

- **A clone is a working site.** Everything the page needs is committed; nothing has to be built before serving.
- **Every image change is two steps:** edit sources, run the build, commit the diff. Forgetting the build means the committed derivatives no longer match the sources, and nothing detects that.
- **`manifest.json` and `index.html` are generated files living in the repository.** Both are touched by the build, so a hand edit is lost on the next run. The preload block is delimited by HTML comments for exactly this reason — without them the build refuses to touch the file and only warns.
- **ffmpeg becomes a prerequisite for contributing an image.** A contributor without ffmpeg cannot add a plate, even though the site itself needs nothing.
- **The build is idempotent.** Running it twice on unchanged sources produces a byte-identical tree, verified on 2026-11-30.
