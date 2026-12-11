# Backlog

Ideas that were considered and parked. None of them is started.

## /lab page: only if it ships as a shadcn registry

A `/lab` route that shows the site's small pieces on their own: the dock island, the morph icons, the scramble link and the self-typing terminal.

**Condition (decided 2026-12-11):** build it only if each piece is also published as a shadcn-compatible registry item, so it can be installed with `bunx shadcn@latest add <url>`. Without the registry, the page is just a demo nobody can use, and it shouldn't be built.

What it would take, roughly:

- A `registry.json` and one `registry-item` per component (files, dependencies like `motion`, `@tabler/icons-react`, and the CSS tokens each one reads).
- Each component made standalone: no imports from `@/lib/dock-status` that a stranger's app doesn't have, and tokens passed through CSS variables.
- The registry JSON served from this site (for example `public/r/<name>.json`), with `/lab` showing a live demo and the install command for each.

## Declined (don't rebuild without asking)

- **Phone bottom sheet** for the case-study preview. Declined 2026-12-11.
- **Bengaluru sky** (a second header sky for the Bengaluru project). Declined 2026-12-11.
- **"Last commit 2h ago" status line.** Declined 2026-12-11.
- **Shift slow motion and inspect mode** (the "craft modes" from PR #10). Built, then removed 2026-12-11: the user decided they don't make sense on the site. They're in commit 60c0646 if ever needed.

The prototypes of the first two are kept in a git stash on `proto/next-ideas` (`git stash list`). That stash also holds the card to case-study morph, which was later kept (see below).

## Kept with a limit: the card to case-study morph

Kept 2026-12-11, with one condition: **the work cards keep linking where they do in production** (the live site in a new tab, or `/work/[slug]` when there's no live site). Don't point the cards at the case study pages. The morph plays only when someone moves between the home page and a case study some other way: the palette's "Case studies" rows, the case study's "Work" back link, or the browser's back button.
