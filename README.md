# Space Designer

Walk through a plan, compare finishes, place furniture and price a layout.
A guest can try a change in private and share a snapshot with the owner.
Only the owner can choose the final design.

Space Designer projects a versioned 2D plan into a first-person scene, a
cutaway model and an editable floor plan. These views, the illustrated
style rounds and the shopping list use one design per participant. The
interface is in German. Both example homes and all shop entries are fictional.

## Start with a plan

Use Node.js 22.13 or later with built-in SQLite. From a source checkout run

```sh
npm ci
npm run build
node bin/space.mjs validate --project examples/studio.json
node bin/space.mjs scene --project examples/walkup.json
npm run demo -- --port 8080
```

Open the printed guest link in one browser profile and the owner link in
another. The loopback demo uses a temporary database. Keep both links
private. Stop the demo with Ctrl+C. For a static, browser-only example,
serve only the contents of `dist/demo/` on a dedicated HTTPS origin.

The [release archive](https://github.com/skyyware/space-designer/releases)
runs without npm. Its [quick start](docs/runtime.md) covers verification and
the bundled CLI. The product ships through GitHub Releases. The package
manifest blocks accidental npm publication.

## Use it

- **Stil** offers three rounds of four illustrated choices. Open **Mein Raum**
  to compare them from one viewpoint. Individual product choices remain
  independent. Choose **Abstimmen** to share a snapshot.
- **Raum** opens the same design for walking, orbiting or editing from above.
  Walk with WASD, arrows or the left touch control. Drag to look up, down
  and around. A room choice follows a continuous route if one is clear.
  Use F for fullscreen, Escape to leave and Home to return to the entrance.
  Tap an item or use **Objekt** to move, rotate, swap or undo. In the floor
  plan you can also drag. If WebGL fails, continue in the floor plan.
- In **Modell**, choose a room to hide obstructions in nearby rooms.
  **Alles zeigen** brings the whole plan back into view. **Einzelraum**
  returns to the selected room. Choosing another object in that room
  keeps your angle and zoom. The frame adapts to the available space.
- The camera button or **P** saves the current 3D view without controls.
  Open **Mein Album** to review, download or explicitly share a picture
  with invitees. An installation can also provide a **Galerie**. With
  no image service connected the camera saves a 3D still. The static
  demo downloads the still directly.
- **Einkauf** groups options on one card per decision. Choose **Varianten**
  to see the other models. The selected model appears first. **Tauschen**
  replaces it in the basket and scene. Separate parts have separate cards.
  The basket lists only selected products. **Versand offen** means the
  subtotal excludes delivery. Enter zero only for known free delivery.
  Use **Details** for price changes, pickup and fit. The sketches show
  approximate proportions. Shop links open separately. No order is placed.
  A set of chairs has one unit price. Each planned seat can move separately.
  In **Raum**, select an extendable table to try both sizes and check
  the space around each chair. Undo restores the previous size.
- **Chat** searches the project's reviewed products. Try a category, then
  a price ceiling or pickup. Search runs locally. Selecting **Zu meinem
  Einkauf** changes only your basket and scene. Recheck dated offers,
  delivery and stock at the shop.

With the keyboard, choose a picture with Enter and continue to the next
round. Focus moves to the remembered choice or the first picture.
In **Einkauf**, Tab from the profile to reveal the basket shortcut on
wide screens. Enter skips the product list. Tab from delivery to budget
and use Shift+Tab to go back. Editing the numbers updates the totals
without closing an open product or discarding focus.

## Integrate

Start with the [agent skill](skills/space-designer/SKILL.md) for a runnable
import, preview, apply and restore. The [plan contract](docs/plan.md)
explains coordinates, evidence layers, constraints and pricing. See
[hosting](docs/hosting.md) for invitation management and the optional Stage
adapter. Keep each real installation in a separate private project.

## Test and release

```sh
npx playwright install chromium firefox webkit
npm run check
npm run test:matrix
npm run release:bundle
```

The matrix exercises the built client on phone, tablet and desktop profiles.
Landscape checks turn the phone during a walk and an edit, test the
touch targets at three widths and reopen a scrolled editor in a new tab.
The photo checks use a test image adapter. Change the scene while an
image is pending and verify the original frame and pose after reopening.
Use `node tests/matrix.mjs webkit:phone` for one case. Screenshots and
failure traces go to ignored `output/`. The bundle command uses Python 3.9+
to produce a versioned tarball and SHA-256 file in `dist/`. Inspect the
archive, run its quick start, and release the two files from the tested tag.
See [the checkpoint](docs/checkpoint.md) for current evidence and limits.

[MIT](LICENSE) covers the project. Keep the [asset and dependency notices](docs/assets.md).
