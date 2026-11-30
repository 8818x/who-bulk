# ADR-0005: The lightbox is a native `<dialog>` and the route is a hash

## Status

Accepted. Applied in `ca23cba`.

## Date

2026-11-30

## Context

Clicking a card opens the full-size image over the grid. That overlay needs four things a hand-rolled one gets wrong: focus trapping, Escape to close, a backdrop that also closes, and a way to deep-link a single image.

The site is served by GitHub Pages as static files, from one HTML entry point. There is no server rewrite, so any address a visitor can open must resolve to `index.html` on its own.

## Decision

Use the platform's `<dialog>` element, opened with `showModal()`, and put the deep link in the fragment.

- Escape, the backdrop and focus containment come from `showModal()`. `app.js` adds Escape handling anyway (`keydown`) so that behaviour does not depend on the platform's default alone.
- The route is `#/<id>`. `open()` sets it with `location.hash`, `step()` overwrites it with `history.replaceState`, and `close()` strips it. `hashchange` is wired to `syncFromHash()`, so pasting a link opens that image on load.
- Stepping uses `replaceState` on purpose: pressing back after browsing ten images leaves the gallery instead of walking back through ten previous images.

## Alternatives Considered

### A hand-built overlay `<div>` with `role="dialog"`
Full control over transitions and z-index. Rejected because it means reimplementing focus trapping, Escape, `aria-modal`, and the inertness of the rest of the page — four things `showModal()` provides and that a five-image gallery has no reason to own.

### A `<dialog>` opened non-modally with `show()`
Would allow scrolling the grid behind the lightbox. Rejected: the lightbox is meant to take over, and a modal is what the interaction actually is.

### Path routing (`/<id>`) instead of a hash
Cleaner URLs. Rejected because GitHub Pages cannot rewrite an arbitrary path to `index.html`; the only workaround is a `404.html` handoff, which makes every shared link arrive as an HTTP error.

### Query-string routing (`?image=<id>`)
Works without a server. Rejected because a shared `?image=sakon/primmie` previews and reads worse than `#/sakon/primmie`, and because each view change risks a reload if the handler is missed.

### History API with `pushState` on every step
Would make back-button walking through images possible. Rejected deliberately — see the Decision above: the back button should leave the viewer, not rewind it.

## Consequences

- **Two HTML entry points do not exist**, so a single meta-tag CSP would be sufficient if one were added; today the page ships none.
- **`#/<id>` works with no server support and no 404 page.** The fragment is never sent to the host, so the link always resolves.
- **Nothing about a shared link reaches the server.** The fragment is invisible to GitHub Pages' request logs, so no one — the owner included — can see which image was opened from a link.
- **Link unfurlers and per-image indexing do not work.** Every `#/<id>` previews as the site's single title and description, and every image competes for the same document.
- **The lightbox's open state lives in two places at once** — `dialog.open` and `location.hash` — and they are reconciled by hand in `close()`, the `close` event, and `syncFromHash()`. Three code paths set the same state, which is the kind of duplication a router would have centralised.
- **Escape is handled twice**, once by the platform and once by the explicit `keydown` listener. The duplication is deliberate belt-and-braces, but it means a change to one path may not be reflected in the other.
