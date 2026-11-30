# ADR-0004: Tags are folder names, with no registry

## Status

Accepted. Applied in `ca23cba`.

## Date

2026-11-30

## Context

The gallery has a filter row: `All` plus one button per category, each carrying a count. The categories are not fixed — they are whatever groupings the artwork happens to need, and a new one should not require editing code.

Two ways to model that: a registry (a tags file, a config, an enum) or deriving the set from the filesystem.

## Decision

A tag **is** a folder name under `sources/`. The build writes it into the manifest as `tags: [row.base]`, and `renderFilters()` derives the button set from the manifest at runtime:

```js
const tags = [...new Set(items.flatMap((item) => item.tags))].sort();
```

The label is the folder name with a capitalised first letter (`label()` in `app.js`). Counts come from filtering the manifest, not from a stored number.

There is no tag file, no config key, and no list to keep in sync.

## Alternatives Considered

### A tags array in a config file
Explicit and easy to validate. Rejected because it creates a second place a tag must be declared: adding `sources/yuzu/` would also mean editing the config, and the build would have to fail when the two disagree. Deriving from the folder makes the directory the single source of truth.

### Tags in the manifest, hand-maintained
The manifest already carries tags — but it is generated. Hand-maintaining it would mean the build overwrites the curation, and [ADR-0001](0001-author-time-derivatives.md) already commits to the manifest being build output.

### Multi-tag support (one image in several categories)
The schema already allows it: `tags` is an array, and both `renderFilters()` and `applyFilter()` use `includes()`. Rejected in practice for now, because the build writes exactly one tag per image (`[row.base]`) and there is no folder layout that would express two. Supporting it later is a build change, not a page change.

### Derive tags from a filename prefix instead of a folder
Closer to a flat directory. Rejected because the folder already groups the full and thumb derivatives per tag (`images/<tag>/`), which is the layout the manifest paths and the CDN URLs both depend on.

## Consequences

- **Adding a category is `mkdir`.** No code change, no config, no rebuild of the routing — the new button appears because the manifest changed.
- **Renaming a folder renames the tag, the id, and every URL.** An id is `<tag>/<stem>`, so a folder rename invalidates any shared `#/<tag>/<stem>` link. Nothing redirects old ids, and nothing warns.
- **A folder name is displayed as a label after capitalising its first letter.** A tag that is not a single lowercase word will look wrong in the header, and there is no display-name override.
- **Tag order is alphabetical by folder name, not curated.** `All` is first by construction; the rest cannot be reordered without renaming folders or changing `sort()`.
- **One image, one tag.** A portrait that plausibly belongs to two categories must be duplicated into two folders, which duplicates its derivatives and its id.
