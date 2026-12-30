# Continuation checkpoint · 30 December 2026

**Release revision** · `v1.16.2`, plan schema 1, SQLite user version 1.
Resolve the release commit with `git rev-parse 'v1.16.2^{commit}'`.
The runtime archive is `space-designer-1.16.2.tar.gz`.
Its SHA-256 digest is
`34f967486868d2cc97b864d59f5380b52d0b77f9cc777c227788beb0a43ec5df`.

Chat used to restore product cards without the question that led to
them. It also displayed suggestions before submission. Keep the active
tab and basket when reopening, but start each Chat visit with a blank
field. Ignore saved matches and discard late responses after leaving
or clearing Chat. Test entry, typing, submission, a follow-up and a
fresh tab. Check that the catalog still resumes its own search.

At 320 CSS pixels, the original prompt lost its last word. Check
both the first search and a follow-up at this width. Search uses
a color to narrow a product choice. A matching color or room name
alone could previously send the comparison to another category.
Test a known item, a color from another category and an unknown
item in a named room before changing the ranking rules.

A short term could previously select an unrelated finish. Splitting
a compound term could also leave a user without a next step. Check
the exact category, variants of its spelling and a price below the
lowest offer. A suggestion should keep the requested category even
when no item meets the price. Unmatched queries lead to rooms or
categories from that plan. Free text stays in the tab.

Deploy the [client and server together](hosting.md#chat-visibility).
The browser uses `chatActive`. Chat and photo status copy omits
provider names. The cube shows its top face. Keyboard focus
changes the background of the search field. Check both keyboard
and touch with the chat connection enabled, then disconnect it.

Optional [speakers](plan.md#search-offers) share the TV stand.
A stereo pair costs one set. The default display and every offered
screen must fit on each support with every audio option. Older
runtimes reject the new forms. Check the active plan and saved
choices before reverting an installation.

## Previous releases

Version 1.15.2 keeps the catalog filter when a fast edit overtakes
an [earlier view](hosting.md#interrupted-edits). Previously the
browser could stop saving views even though it had saved the basket.

In the phone tests, hold a filter request until the server saves an
item. Let the old view return 409 before delivering the edit receipt.
Check that the new view uses the next draft revision and a fresh tab
restores the filter and item. In a second tab, try to change the view
and budget after a different tab saves a new budget. The stale tab
must show a conflict and leave the newer budget intact.

Version 1.15.1 corrects the [direct entry](hosting.md#direct-entry-with-a-separate-plan)
prompt in an old tab. A catalog update can make a tab stale while the
session stays valid. The former message asked for a personal link.
On a 409 from the profile check, **Zur Wohnung** now leads back to
the current profile without asking for another link. The tab still
clears the previous view and stops writes. Keep a 401 for an expired
session separate from this case.

In the browser matrix, save an unpriced selection and reopen the
filter. Simulate the stale profile response. Check that the old view
disappears, the link has a full touch target and the tap restores
the saved choice without requesting admission or saving again.
On a narrow product card check where the unit wraps.

Version 1.15.0 adds [secondhand options](plan.md#secondhand-choices)
and two-piece sofa footprints. A missing price leaves the total and
budget remainder open. Verify that clearing a personal price restores
the open line, including on a fresh tab. A price limit must exclude
unpriced items. The advice adapter rejects all handovers.

Use `footprints` for collisions and route planning. Test both sides
and all four rotations. The main anchor is stable. Check the long
seat in the map, model and walk. `tests/reuse.test.mjs` also checks
the model bounds, open space and shelf, chair, desk and table forms.
On narrow screens a confirmation covered the basket summary. A change
now updates the live region without putting a message over the total.

Search favors the exact name of a decision. A plural query for a chair
set used to pick a single desk chair. Compare both queries and check
that an explicit color narrows the result. A generic secondhand source
used to appear twice on the same card. The second label now marks
an estimated size when the model has one.

Keep superseded IDs in the catalog. A saved selection still counts
towards the visible limit. Test a [catalog extension](hosting.md#extend-the-catalog-while-keeping-visits)
on both databases when offering direct entry. Earlier packages cannot
read the new product fields. Recheck compatibility before rollback.

Version 1.14.2 [restores sessions](hosting.md#direct-entry-with-a-separate-plan)
from the profile before requesting a new visitor workspace. A dropped
admission request used to block a fresh tab even for a signed-in guest.
Test with a saved design and an unavailable admission endpoint. A new
tab must still open that design. The phone and tablet cases also drop
the first response for the profile or plan. A new visitor without a
confirmed session must be able to try again from the ordinary URL.

The guided walk checks shortcuts at intervals no greater than the
clearance used for those shortcuts. Wider spacing missed a narrow
collision near a door jamb. Keep the shallow approach in
`tests/world.test.mjs` and rerun it at different frame intervals.
Room dimensions, collision radii and plan storage did not change.

Version 1.14.1 [checks interrupted saves](hosting.md#interrupted-edits)
for private edits. A phone test drops the request before delivery.
A tablet test lets the server accept the edit and drops its reply.
Both must reopen the requested design at revision one. Only the phone
case may submit the same request a second time. Retest a stale tab,
a changed session and an explicit vote whenever this path changes.
The renderer, CLI, example plans and storage format are unchanged.

In 1.14.0 [direct entry](hosting.md#direct-entry-with-a-separate-plan)
can start a personal design without an invitation. Check the ordinary
URL in a clean browser and with a valid guest and owner session.
An operator must explicitly approve a separate visitor plan and pin
its bytes. Its SQLite file has a separate identity. Recheck recovery,
refusal of group actions, the private album and stale tabs on updates.
Test an invitation in the same tab after sign-out. A previous guard
blocked the new link along with stale writes. Recheck that a genuine
write conflict still pauses saving.

The [advice protocol](hosting.md#chat-visibility) requires an active
connector with catalog comparison support. Model input comes from
the reviewed catalog and a short list of preferences. No raw search
text or participant data should reach the connector. Check a positive
recommendation, duplicate request, withdrawal, cancellation, reload
and service loss. Use the synthetic test connector in this repository.
A deployment must verify the actual provider independently.

In 1.13.0 the default navigation contains **Stil**, **Raum** and
**Einkauf**. The [chat indicator](hosting.md#chat-visibility) depends
on the server's latest connection check. A saved tab or a working
image service alone cannot establish that connection. Recheck a
disconnect both with chat open and after closing the browser tab.
The matrix uses a test connection. The release includes no Codex
account, model interaction or shell access for participants.

Some reviewed products are only discoverable through search. Keep
**Katalog durchsuchen** available in **Einkauf**. Check empty results,
the return to existing filters, a change to the basket and reopening
the selection. The optional `search` field in a saved workspace holds
the category and item IDs. Earlier versions skip a saved view that
contains this field. Designs and baskets are stored separately.

In 1.12.0 the first view can use a separate pair of angles for a
portrait screen. Compare a new visit on a phone and a wide screen.
After rotation and a fresh tab, verify the saved camera still wins.
A narrow cutaway can place the photo controls left of the model
and the zoom buttons on the right while an object is selected.
Check the controls again with an expanded table or a long label.

The plan lines and room comparison use the same wall
segments. A net dimension may be the sum of several shorter runs.
Open the sample foyer and compare both sides of the library door.
Check the lengths even when the total matches the drawing.

In 1.11.0 [drawing distances](plan.md#read-a-source-drawing) track the
outer edges of placed furniture, openings and walls. A room with a
drawing can record up to eight labelled distances under `drawing.gaps`.
Use `gapMeasures(plan, room, state)` for results and `inspect` to see
differences or obstructions. A drag updates the focused map before
release. Check the same piece after a swap, undo and a fresh tab.

For an existing installation, [extend the drawing](hosting.md#extend-the-catalog-while-keeping-visits)
only once with new distances. Revalidate the previous and proposed
plans. The extension preserves the participant scope and invalidates
old write sessions. The optional public projection omits the drawing
and its reference labels.

In 1.10.0 [room lighting](plan.md#light-in-the-room) follows each
external opening, the chosen curtain, furniture footprints and bulbs.
Look through a doorway before and after walking through it. Lights
should stay with their room. Keep the camera still while switching
a lined curtain for a sheer one. Undo should restore the first view.

The first turn used to pause while new materials compiled. The walk
now prepares the remaining materials when it settles. Check a full
turn on a narrow phone and look down at the foot of the bed.
The cover should clear the mattress and the pillows should sit on it.
The geometry and daylight tests cover these cases. Browser emulation
does not measure frame rates or thermal behaviour on a physical phone.

In 1.9.0 each room can follow the orientation and written dimensions
of a source drawing. Compare the walls, openings and hinge against
the [plan](plan.md#read-a-source-drawing). In the focused room, move a
piece right and undo. Check the same piece in the cutaway and walk.
A room selector obscured the upper dimension on a wide screen.
Check the labels with the editor open. The browser test checks their
position and where the piece lands after a drag and a button press.

A product can supply a position for its particular shape. A participant's
saved position takes priority. New finishes and forms support textiles
and spindle chairs. For an additive update, use the
[extension procedure](hosting.md#extend-the-catalog-while-keeping-visits).
Check existing visits, photos and votes before switching. Test the
reverse change with a proposal for a product absent from the older
catalog. A downgrade must stop even if every basket is empty.

In 1.8.0 the optional desk computer adds two original games.
SparCraft II requires the player to collect parts, deploy two types
of robots and defend a workshop. In Anno Nimmerle, upgrading the
press solves the first bottleneck. A reserve protects the cost of
the remaining buildings. Both games use the four action buttons
or number keys. The [desk configuration](hosting.md#optional-desk-computer)
stays the same.

Check the first purchase that uses the remaining balance. Try to
spend again immediately, before the next delivery. A rejected
order must leave the balance and the scene unchanged. Finish a round,
restart, then quit to verify the seat, camera and personal draft.

Each browser profile now runs against its own fixture. A failed
visit previously left a live share for the next test. In WebKit,
a pointer release can precede the last rendered camera frame.
Measure the completed drag before changing the host's furniture.
The resulting pose must survive the update and the view switch.

In 1.7.0 an installation can connect a desk and chair with
`SPACE_DESK_PLAY`. See [the hosting guide](hosting.md#optional-desk-computer).
Select the desk, sit down and open the computer. Sound starts off.
The game loads on demand and keeps its score only while open. Test
the first goal, a pause, turning a phone sideways, a full match and
a rematch. Closing the desktop must return to the same seat, pitch
and yaw. Compare the draft, basket, vote and revision before and after.

In the studio example the monitor and chair previously faced away
from one another. Check both sightlines whenever editing a layout.
A near-centre touch can differ by one pixel. The controller accepts a
small axis tolerance so players can make a straight shot. Check that
diagonal steering still works and that focus returns to the room.

In 1.6.0 an operator can allow owner-reviewed web snapshots of an
approved plan. Keep the setting unset on private installations. See
[the hosting guide](hosting.md#optional-web-tour) before enabling it.
Test an owner, an invitee and an anonymous browser independently. The
reviewed scene omits names, source text, original IDs, camera markers,
assets and prices. The room geometry remains visible to link holders.
A new publication replaces the prior URL. Withdrawal closes open views.

A browser can exit fullscreen just before the last workspace save.
A single animation frame proved too short to distinguish that exit
from a deliberate user action. The in-page walkthrough now stays
expanded. In the Firefox tablet test, drop native fullscreen, close
the tab and reopen. Check the viewpoint and minimap. Then press
Escape and check that a new tab restores the normal interface.

In 1.5.0 each participant chooses between a private draft, a snapshot
and a live tour for invitees. The switcher and product breakdown use
the same read-only projection. Test the group with two browser contexts.
One proposes an item, the other changes a vote. Check a fresh tab, then
watch a saved move and withdrawal during an open visit. A newly active
live share rejects an old tab's save until that tab reloads. A viewer
keeps its own camera unless an object moves into that position.

Use a separate database per installation. A personal link restores one
participant. A display name does not prove a distinct identity. No web
publication follows from an invitation, vote or purchase selection.

In 1.4.0 the camera saves a private still in a walk or rotated model.
If the user changes a design while rendering, the album keeps the
earlier projection, camera and placement. The browser test changes a desk
and the view, closes the tab and checks the result against the saved
reference. Test again after a change to the camera or save queue.
Wait for a seat transition to finish before measuring a stationary pose.
The fixture simulates a provider. The [operator contract](hosting.md#pictures)
keeps generation off until a protected adapter reports its capabilities.
An invitation does not grant access to anyone else's unshared pictures.

Search reviewed products in **Einkauf**. Enter a type, narrow by price
and add a result. Verify the total and the new model after a fresh tab.
When a support and an accessory have separate decisions, check both in
the inspector. A transient notice should leave the camera controls clear.
The optional reflection figure is built from primitives in the plan.
Turn off reflections and check that no character remains.

In 1.3.0 a set of chairs has one unit price and independent placements.
Extend and fold a table, then substitute a fixed top. Inspect the footprint
in both views and verify the restored state after reopening a tab.
Before changing an occupied plan, follow the [update procedure](hosting.md#change-a-plan-with-active-drafts).
Tests exercise retired products, personal offsets, unchanged originals,
incompatible snapshots and stale tabs. A rotation can change which object
blocks a route. Check the actual collision before assuming a clear path.

In 1.2.0 the catalog has one card per decision. Try two decisions on the
same item, open the alternatives, replace an item and reopen the tab.
A bundle can cover another decision. Count it once and distinguish
unknown delivery from free delivery. A collapsed card can contain buttons
that cannot receive focus. After jumping back from the basket, verify the
first visible action with the actual keyboard.

Check the signed-out HTTPS page and decode its 1200 × 630 illustration.
Only the configured origin may supply the absolute preview addresses.
The standalone demo has no deployment origin and skips these fields.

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

## Checks for 1.16.2

- Node 22.21 passed 179 tests. The two new display checks failed
  before the fix. The workspace check also covers a legacy record
  with a scrolled comparison and a separate catalog search.
- A clean offline install matched all twelve installed dependencies.
  Two builds produced the same archive. Each of its 69 entries
  matched its source or build output. Both examples passed validation.
  The CLI applied the reviewed title change and restored the exact
  bytes of the sample project.
- PHP 8.4 and Stage `421f23a` served 29 demo assets, refused five
  unknown paths and rejected writes. The revised browser matrix passed
  a syntax check. There was no new cross-browser run for this release.

## Checks for 1.16.1

- Node 22.21 passed 177 tests. A clean offline install reproduced
  all twelve dependencies. Two builds produced identical archives.
- Checked the 69 files and the public assets for private references.
  Both examples passed validation. The CLI restored the exact source
  bytes after a reviewed edit. PHP 8.4 and Stage `421f23a` again
  served 29 demo assets and rejected unlisted paths and writes.
- The matrix now measures both prompts with the loaded font at
  320 × 568. It passed syntax checks. Use the native browser for the
  installation check. No new cross-browser run is claimed here.

## Checks for 1.16.0

- Node 22.21 passed all 175 tests. The lockfile reproduced the
  active dependency versions in a clean offline install.
- Two builds produced identical archives. Each of the 69 members
  matched its source or build output. Both examples validated.
  The [skill](../skills/space-designer/SKILL.md) restored the original
  project byte for byte after import, preview, apply and undo.
- PHP 8.4 and Stage `421f23a` served 29 demo assets. Five unlisted
  paths and a write request failed as expected.
- The browser matrix includes new checks for the focused input and a
  follow-up after an unknown query. This release used the native
  browser path. The cross-browser results below belong to 1.15.2.

## Previous checks for 1.15.2

| Check | Evidence |
| --- | --- |
| `npm run check` with Node 22.21 | 167 tests plus Chromium guest, owner, saved vote, shopping, stale-tab conflict and editable WebGL fallback |
| `npm run test:matrix` | Chromium 161, Firefox 162 and WebKit 27.2 in phone, tablet and desktop profiles. Interrupted saves, reordered replies, stale visitor tab, edit, undo, orbit, new tab, mood, finishes, cart and map |
| `php tests/stage.php /path/to/vendor/autoload.php` | PHP 8.4 with Stage revision `421f23a` served 29 assets, rejected five unlisted paths and refused POST |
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
