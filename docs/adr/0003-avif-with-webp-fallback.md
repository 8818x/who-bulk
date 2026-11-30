# ADR-0003: Two formats per derivative — AVIF preferred, WebP fallback

## Status

Accepted. Applied in `aef7beb`.

## Date

2026-11-30

## Context

Every derivative is published as two files: a WebP and an AVIF of the same pixels. `app.js` wraps each image in `<picture>` with an `image/avif` `<source>` and a WebP `<img>` fallback, so an AVIF-capable browser never downloads the WebP.

The project previously shipped WebP alone.

The measurement that forced the change, taken when the build switched: AVIF is about 36% smaller than WebP at these sizes. Current figures for the largest image in the set:

| File | Bytes |
|---|---|
| `images/sakon/sakondere.avif` | 114 KB |
| `images/sakon/sakondere.webp` | 176 KB |

## Decision

Publish both formats for every size, prefer AVIF in markup, and keep WebP as the `<img>` fallback. `tools/build.mjs` writes them in one pass over the same source, at WebP quality 82 and AVIF CRF 32.

The `<picture>` element is what makes this a fallback rather than a duplicate download: the browser reads the `type` attribute on `<source>` and skips AVIF entirely if it cannot decode it.

## Alternatives Considered

### AVIF only
Smallest repository and simplest build. Rejected: a browser without AVIF gets no photograph at all, and the `<picture>` fallback is the only thing standing between the gallery and a blank card. AVIF support is broad in 2026 but not universal, and this decision predates any analytics that would justify dropping it.

### WebP only (the previous state)
Universally supported and one encoder flag. Rejected on the measurement above — it is the larger of the two by roughly a third, and the gallery's whole payload is images.

### `<picture>` with a JPEG fallback
The most compatible three-format ladder. Rejected because WebP support is broader than AVIF and already near-universal; a JPEG tier would add a third file per size for a browser that is rarer than the one AVIF excludes, and JPEG is larger than WebP anyway.

### Serve AVIF through the same `<img src>` and let the CDN content-negotiate
This is what a real image CDN does with an `Accept` header. Rejected because jsDelivr serves files as they are and does not negotiate formats; the choice has to be made in markup.

## Consequences

- **Two files exist for every size**, so the repository holds roughly 1.6× what an AVIF-only set would. Current total: 20 files, 1.3 MB.
- **The build writes both from one source pass**, so the two can never diverge in pixels or dimensions — they are the same `scale` filter, encoded twice.
- **`manifest.json` stores a two-element array per size**, `[webp, avif]`, ordered. `picture()` relies on that order: index `0` is the `src`, index `1` is the `source` srcset. Reordering the array silently swaps the fallback and the preferred file.
- **The build's soft budget of 90 MB counts both formats.** Reaching it with duplicated encodings is the reason the budget is a warning and not a failure — the number it guards is not the one that decides whether the site is fast.
- **AVIF encoding is slower than WebP.** The build is a one-shot author command, so wall-clock cost only affects the person adding an image, not a visitor.
