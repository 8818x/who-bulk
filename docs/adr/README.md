# Architecture Decision Records

Decisions that are expensive to reverse, oldest first. Format follows the MADR-ish shape used in `docs/agents/domain.md` of the sibling Kyuu repository: Status, Date, Context, Decision, Alternatives Considered, Consequences. Vocabulary follows [`GLOSSARY.md`](../../GLOSSARY.md).

Code is cited by function or constant name, not by line number, because `app.js` and `tools/build.mjs` change often.

- [ADR-0001 — Derivatives are built locally at author time, not on request](0001-author-time-derivatives.md) — Accepted
- [ADR-0002 — Serve gallery images from jsDelivr, not GitHub Pages](0002-serve-images-from-jsdelivr.md) — Accepted
- [ADR-0003 — Two formats per derivative: AVIF preferred, WebP fallback](0003-avif-with-webp-fallback.md) — Accepted
- [ADR-0004 — Tags are folder names, with no registry](0004-tags-are-folders.md) — Accepted
- [ADR-0005 — The lightbox is a native `<dialog>` and the route is a hash](0005-dialog-and-hash-routing.md) — Accepted
- [ADR-0006 — Originals stay out of the repository](0006-sources-are-not-published.md) — Accepted
