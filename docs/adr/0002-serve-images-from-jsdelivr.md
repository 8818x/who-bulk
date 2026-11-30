# ADR-0002: Serve gallery images from jsDelivr, not GitHub Pages

## Status

Accepted. Applied in `0455f42`.

## Date

2026-11-30

## Context

The repository contains the derivatives it serves: 20 files, about 1.3 MB today. GitHub Pages is willing to serve them, and the site already deploys through a Pages workflow.

Two forces pushed against serving them from Pages:

- **Pages has a soft 1 GB limit on a published site**, and this repository is one of several the owner maintains. Images dominate any gallery's repository size, so the ceiling arrives faster here than anywhere else in the project.
- **Pages sends `Cache-Control: max-age=600`** and offers no way to change it. A CDN can cache an immutable image far longer, which matters for a five-image gallery a visitor is likely to reopen.

## Decision

Keep the derivative files in the repository, but serve them through jsDelivr by default. `site.json` holds `imageBase`, and `app.js` joins it onto the manifest's relative paths at runtime through `asset()`.

```json
{ "imageBase": "https://cdn.jsdelivr.net/gh/8818x/who-bulk@main" }
```

`tools/build.mjs` reads the same field when it injects `<link rel="preload">` tags into `index.html`, so the preload URLs and the runtime URLs cannot drift apart.

The manifest intentionally stores **relative** paths (`images/sakon/primmie.avif`), never CDN URLs. The base is a single field, not a fact baked into 20 manifest entries.

## Alternatives Considered

### Serve everything from GitHub Pages
Simplest, and it works today. Rejected because it puts the artwork's bytes against the repository's 1 GB ceiling with no caching benefit, and because the margin it leaves on the one host that also serves the HTML is smaller than it needs to be.

### Move only the images out; keep a second repository for them
A common pattern — a `-assets` repository cloned beside the code one. Rejected because it doubles the number of places a new image has to be committed to, and the build would then have to push to two repositories instead of writing one directory.

### A dedicated image CDN with on-demand resizing
Rejected in [ADR-0001](0001-author-time-derivatives.md) for the same reason: it is an account and a bill for five images.

### Commit absolute CDN URLs into `manifest.json`
Rejected because the manifest would then be wrong on any fork, on any local server without the CDN, and on any future move to a different host. Keeping paths relative and the origin in one field costs one `asset()` call and keeps the manifest portable.

## Consequences

- **The page depends on a third party at runtime.** If jsDelivr is unreachable, every image fails while the HTML and JS still load, and the gallery renders its cards with broken images rather than an error. Nothing detects this case.
- **Local development is not local by default.** `site.json` is committed with the jsDelivr origin, so a local server also serves images from the CDN unless the file is emptied. The append-only fallback (`imageBase` empty ⇒ relative paths) exists, but the committed value defeats it.
- **jsDelivr's limits apply.** It is a free service with soft usage limits and a documented right to throttle. It caches pinned tags well and the `@main` ref poorly — the URL here tracks `@main`, so a changed image can be served stale from the CDN edge after a push.
- **A push to `main` changes what the CDN serves without any deploy step.** That is convenient and also means a bad image is live as soon as the CDN refreshes, with no Pages run in between.
- **The repository still stores the images.** This defers the size ceiling, it does not remove it — the bytes are in git either way, and the 1 GB limit named in the context still applies to the repository itself.
