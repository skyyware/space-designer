# Continuation checkpoint · 19 December 2026

**Release revision** — `v1.1.3`, plan schema 1, SQLite user version 1.
Resolve the release commit with `git rev-parse 'v1.1.3^{commit}'`.
The runtime archive is `space-designer-1.1.3.tar.gz`.
Its SHA-256 digest is
`8db54291ad05ceb8bf1c7fc9d55c25f45905d2104030b09bff3411dc59893d8c`.

In 1.1.3 the next style round puts keyboard focus on the saved picture
or the first option. Toggling a filter used to lose focus when the list
changed. Delivery edits replaced the budget field before Tab reached it.
Keep the input nodes in place when updating prices. Verify the unit price,
line amount, goods, delivery, basket shortcut and budget after a valid
edit, a rejected amount and a reset. After removing an item, focus its
neighbor's name or the delivery field if the basket is empty.

Exercise the actual Tab order between controls before pressing Enter.
On macOS the WebKit test uses Option+Tab to reach buttons. Programmatic
focus after a pointer click can leave keyboard focus styling inactive
in Firefox. The matrix checks the focused element and its visible state.

On a landscape phone the footer used to intercept movement controls.
The editor could also cover the room selector and most of the scene.
Version 1.1.2 moves the editor to the side and keeps the lower controls
apart. Test the center of each touch target at 568 × 320, 780 × 360 and
844 × 390. While seated, check that standing up and switching fullscreen
have separate targets. Close and reopen the tab in the seat. Verify the
same view, stand and compare the stored design with the original.
Reopen a scrolled inspector at the same size, then rotate.
Check the visible action after a resize. A pixel offset can change when
all the content now fits.

The 1.1.1 cutaway keeps the chosen angle and zoom when inspecting another
item in the room. A tall object in a neighboring room used to block the
view and intercept clicks. The focused cutaway now draws and picks only
the active room. Switch to the whole model to see all rooms together.
Test a high shelf on a phone with the editor open, switch scope, then
close the tab and return. Keep both views on the same saved design. The
walkthrough always uses the connected scene.

The shopping view in 1.1 groups alternatives and draws local sketches
from their geometry. Keep accessories out of a sketch when the supplier
prices them separately. Verify two different silhouettes, a swap, a
filtered return in a fresh tab and the same placement in the model.

The walkthrough uses recessed basins, draped fabric, contoured seat
backs, directional light and a reflection confined to the occupied room.
Graphics support determines reflection availability. The background
contains only light. The renderer reuses a surface shader while textures
arrive. Only shipped assets support HTTP revalidation. Test a denied
API request alongside an unchanged asset. Keep the resume control clear
of the minimap on narrow screens.

The 1.0.1 patch keeps a tap on a model from clicking a move button
that appears under the finger. Closing the inspector restores keyboard
focus to the scene. When a browser leaves fullscreen on tab closure,
the next visit restores the in-page walkthrough and offers to resume.
Test a direct tap above the controls as well as a picker selection.
Close the tab while expanded and verify the pose and minimap in a new tab.
The installed plan and participant database need no migration.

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
| `npm run check` with Node 22.21 | 52 tests plus Chromium guest, owner, saved vote, shopping, stale-tab conflict and editable WebGL fallback |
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
