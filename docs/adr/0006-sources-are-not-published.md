# ADR-0006: Originals stay out of the repository

## Status

Accepted. Applied in `ca23cba`.

## Date

2026-11-30

## Context

The gallery is built from five source images totalling several megabytes. Those sources are the author's working files, and the artwork itself is not the author's to redistribute: it is derived from someone else's character art.

Two separate questions got answered together here:

1. **Should the sources be committed?** They are the input to the build, so a fresh clone without them cannot regenerate the derivatives.
2. **Should the sources be published?** They would be, implicitly — anything committed to a repository served by GitHub Pages is downloadable at its path.

## Decision

`sources/` is listed in `.gitignore` and is never committed. Only the derivatives in `images/` are tracked and published, and those are served from jsDelivr rather than Pages ([ADR-0002](0002-serve-images-from-jsdelivr.md)).

`sources/` still exists on the author's disk, and the build reads it from there.

## Alternatives Considered

### Commit the sources so a clone can rebuild
Would make the repository self-contained: clone, run the build, get the same derivatives. Rejected because it publishes the originals — both the multi-megabyte originals and artwork the author does not own. The build's reproducibility was the smaller value.

### Use Git LFS for the sources
Keeps large binaries out of the main object store while still tracking them. Rejected: LFS publishes them just the same, and it adds a client-side dependency and a bandwidth quota to a project with five images.

### Commit sources but serve nothing from them
Technically possible — a `.gitattributes` export-ignore would keep them out of the Pages artifact while still tracking them in git. Rejected because it solves the publication problem but not the redistribution one: the file is still in a public repository's history, fetchable by anyone with the URL.

### Keep sources in a private repository and pull them in
Would separate the artwork from the published site cleanly. Rejected as disproportionate for five files the author already has locally, and it would make the build depend on a second repository's availability.

## Consequences

- **A clone is not a complete project.** It is a complete *site* — the derivatives, the manifest and the HTML are committed, so it serves correctly — but it cannot regenerate an image without the sources. `collect()` returns `[]` when `sources/` is absent, so an early build would have written `{"items": []}` over the committed manifest and replaced the gallery with the empty state. That looked like a successful run. A guard added on 2026-11-30 makes the build refuse instead: it exits non-zero with `sources/ is missing…` and leaves the manifest untouched. Verified by copying the repository without `sources/` and running the build: manifest stayed at 5 items, exit code 1.
- **The build is only runnable by the author** (or someone given the sources). That is a deliberate narrowing, not an oversight.
- **The license question is left open.** Nothing in the repository states what the derivatives may be used for, and they are served publicly. That is a gap, not a decision.
- **`base.txt` names a source that is not in the repository** (`sakon/primmie`). Read by a person without `sources/`, the file references a path that does not exist in the checkout.
