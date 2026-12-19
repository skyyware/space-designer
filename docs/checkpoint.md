# Continuation checkpoint · 19 December 2026

**Release revision** — `v1.0.0`, plan schema 1, SQLite user version 1.
Resolve the release commit with `git rev-parse 'v1.0.0^{commit}'`.
The runtime archive is `space-designer-1.0.0.tar.gz`.
Its SHA-256 digest is
`163d18b69dabae97df6dbcd2eed87078add922792f8c56a7ba83715ad4e2a695`.

## What to preserve

- An installation owns geometry, provenance, permission flags, market and
  dated finishes. The two examples are entirely synthetic. Keep the public
  history and releases free of installation data.
- The [plan contract](plan.md) defines a single participant design. Walk,
  cutaway, plan, style comparison and basket read it directly. The workspace
  has a separate revision. A ballot and the owner's decision are snapshots.
- The [hosting guide](hosting.md) covers the only persistent server. The
  Stage adapter and standalone site serve the sample only. The runtime
  archive contains a bundled API and CLI and needs no package install.

## Checks for this version

| Check | Evidence |
| --- | --- |
| `npm run check` with Node 22.21 | 36 tests plus Chromium guest, owner, saved vote, shopping, stale-tab conflict and editable WebGL fallback |
| `npm run test:matrix` | Chromium 161, Firefox 162 and WebKit 27.2 in phone, tablet and desktop profiles. Edit, undo, orbit, new tab, mood, finishes, cart and map |
| `php tests/stage.php /path/to/vendor/autoload.php` | PHP 8.4 with Stage revision `421f23a` served 28 assets, rejected five unlisted paths and refused POST |
| `npm run release:bundle` | Read the digest, extract into a fresh directory, validate both examples and run the [skill](../skills/space-designer/SKILL.md) through restoration |

The matrix writes direct captures and failure traces to ignored output.
The tablet review exposed overlapping floor surfaces. The support slab now
has an open top. After rendering changes check the grain again while orbiting.
Mobile WebKit does not offer a mouse wheel in the test driver. The visible
zoom buttons exercise the same scale change and retain it across rotation.

## Resume

Read [AGENTS.md](../AGENTS.md) and [the README](../README.md). Check the
current revision and local changes, install the locked dependencies, then
reproduce the affected path with a fresh fictional participant. A change to
the state model needs a stale-tab test and a distinct guest and owner.
Keep deployments and credentials with the installation owner.

The room geometry supports rectangular rooms on one level. Furniture and
lighting are visual approximations. The tests cover browser profiles. They leave
physical device performance and browser-specific review overlays unverified. The UI
currently uses German labels. A change in the plan can invalidate saved
camera views. Test compatibility against an isolated copy before updating.
