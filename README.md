# Space Designer

Walk through a plan, compare finishes, place furniture and price a layout.
Each draft starts private. Invitees can share a snapshot or a live walk.
Only the owner can choose the final design. Operators may enable
[direct entry](docs/hosting.md#direct-entry-with-a-separate-plan) for a
separately reviewed plan. Those visitors have their own drafts and albums.
Group decisions stay with invitees.

Space Designer projects a versioned 2D plan into a first-person scene, a
cutaway model and an editable floor plan. These views, the illustrated
style rounds and the shopping list use one design per participant. The
interface is in German. Both example homes and all shop entries are fictional.

The foyer in `examples/walkup.json` includes a source drawing.
Choose **Raum**, open **Raum und Maße** beside the room selector
and choose **Stellprobe öffnen**. Check dimensions against the sketch.
Move an item, then switch to **Modell** to see it in place.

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
  independent. **Abstimmen** sends a separate ballot with the current
  draft and budget to the owner.
- **Raum** opens the same design for walking, orbiting or editing from above.
  Walk with WASD, arrows or the left touch control. Drag to look up, down
  and around. A room choice follows a continuous route if one is clear.
  Use F for fullscreen, Escape to leave and Home to return to the entrance.
  Tap an item or use **Objekt** to move, rotate, swap or undo. In the floor
  plan you can also drag. If WebGL fails, continue in the floor plan.
- If the installation has a [desk computer](docs/hosting.md#optional-desk-computer),
  select the desk in the walk, choose **An den PC** and sit down. Use
  **PC öffnen** or G. Start **Raketenliga Kreisklasse** and aim for the
  orange net with the arrows or WASD. Hold Space to boost. On touch,
  steer on the left and boost on the right. P pauses the 75-second
  match. Sound starts off. Escape or the close button returns to the
  same seat without changing the draft.
- Two more games share the same controls for pause, sound and exit.
  In **SparCraft II**, gather scrap and build a collector and a guard.
  Tap a lane or use the up and down arrows to direct fire. Protect
  the workshop for 70 seconds. In **Anno Nimmerle**, grow apples,
  press cider and sell 16 crates at the market in 75 seconds.
  Tap a building to expand it. In both games, keys 1 to 4 trigger
  the actions along the bottom of the screen.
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
- **Katalog durchsuchen** in **Einkauf** searches reviewed products.
  Try a category, then a price ceiling or pickup. Search runs locally.
  **Zu meinem Einkauf** changes only your basket and scene.
  Recheck dated offers, delivery and stock at the shop.
  **Der Gruppe vorschlagen** asks for confirmation before adding a
  product to the group's choices.
  **Zum Katalog** brings back the previous filters.
- **Chat** appears only while a [private connector](docs/hosting.md#chat-visibility)
  confirms catalog advice is available. Type a question and press Enter
  or **Vergleichen** to see offers from the reviewed catalog. You can
  narrow the results by price or room. **Neue Suche**, leaving Chat
  and reloading the page each clear the comparison.
  The wording stays in the tab. The model sees product names, dimensions,
  catalog prices and recognized preferences. Only you can add a choice
  to your basket. Without a connection, a previously
  open chat resumes in **Einkauf**. The design and basket stay intact.
- In the catalog, **Abstimmen** on a product casts one vote per decision.
  Tap the counts for a breakdown. A vote can change. A separate count
  lists only the shared designs containing that product.
- **Mein Entwurf** at the top left opens the apartment switcher. Share a
  fixed **Momentaufnahme** or choose **Live freigeben**. Both disclose
  your display name and selected items to the other invitees. A live
  visit follows saved changes and keeps the visitor's viewpoint.
  Use **Freigabe beenden** to stop sharing. A personal recovery link
  gives access to your own account. Keep it private.
- A separate [web tour](docs/hosting.md#optional-web-tour) is off by
  default. On an approved installation the owner can preview and
  publish a fixed view of their own layout under **Öffentlich im Web**
  in the profile. Anyone with that link can see the room geometry and
  furnishings. Use **Öffentlichen Link abschalten** to withdraw it.

With the keyboard, choose a picture with Enter and continue to the next
round. Focus moves to the remembered choice or the first picture.
In **Einkauf**, Tab past search to reveal the basket shortcut on wide
screens. Enter skips the product list. Tab from delivery to budget
and use Shift+Tab to go back. Editing the numbers updates the totals
without closing an open product or discarding focus.

When a plan includes secondhand options, choose **Einkauf** and
**Gebraucht**. Open **Details** to record a personal unit price.
The basket shows what is still unpriced. Choose **Im Raum** to
check a selected piece in place. The plan and 3D view use the same
dimensions, including both parts of a corner sofa.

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
