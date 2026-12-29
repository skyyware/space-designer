# The v1 plan

The [JSON Schema](../schema/project-v1.schema.json) describes the file.
The CLI checks spatial relationships, dates, products, prices and layouts
as well. Start with [studio.json](../examples/studio.json). Compare
[walkup.json](../examples/walkup.json) for a different locale, currency,
building type and two dated renovations.

## Coordinates and evidence

Use `version: 1` and `units: "cm"`. Rectangles use a shared origin. Positive
x points east and positive y points south. Rooms and clearance zones start
at the northwest corner. Furniture uses its centre, width, depth, height
and a clockwise quarter-turn in degrees. Stable IDs join placements,
products and saved designs. Renaming a label should leave its ID intact.

The scene maps a plan point `(x,y)` to `[x,0,y]`. Vertical height is the
middle component. A furniture record has `size: [width,height,depth]` and
`rotationY` in radians. A room has four edges. Openings start at the west
end of a north or south edge or the north end of an east or west edge.
Declare each opening once. The validator derives the other room's edge.
Doors, passages and glazed doorways connect adjacent rooms. Windows never
connect walkable space. An entrance marks a boundary. An outdoor area needs
its own footprint, access and evidence.

### Read a source drawing

The optional `room.drawing` records how to read one room on a sketch.
Set `turn` to 0, 90, 180 or 270 degrees clockwise from north-up.
In the room menu, **Raum und Maße** opens **Stellprobe**. Only this
focused view rotates. Its arrows and drag gestures follow the screen.
The plan and every saved position stay in world coordinates.

Use `walls.n`, `walls.e`, `walls.s` and `walls.w` for the printed
dimensions in those world directions. Each entry has a positive integer
`cm` and optional `label` and `approximate` fields. Set `excludeDoorways`
only for a net wall dimension. This deducts passages, doors, entrances
and glazed doors on that edge. Windows leave the length unchanged.
The API's `wallMeasures(plan, room)` returns both lengths. In an
`inspect` warning, `measurement.difference` is the model length minus
the source in centimetres. A mismatch never resizes the room.

A net length can combine separate pieces on either side of a door.
Use each entry in `measurement.segments` to check a single run. Its
`from` and `to` offsets increase with the world axis along that wall.
Its `span` excludes the opening. The segments of the sample foyer
measure 102 and 112 cm. They add up to the written 214 cm, but neither
can hold a 140 cm cabinet. The room comparison shows both lengths
even when the total agrees. Check windows and fixtures separately.

For a written distance, add an entry to `drawing.gaps`. Use the
original compass `side` and an integer `cm`. Add `approximate: true`
if the source qualifies the number. A room can record up to eight
distances. Each must describe a different pair of edges.

| Endpoints | Example from a fictional plan | Measurement |
| --- | --- | --- |
| Piece and wall | `{"item":"green","side":"n","cm":31}` | North edge of the plant to the north wall |
| Two pieces | `{"item":"work","other":"seat","side":"e","cm":52}` | East edge of the desk to the west edge of the chair |
| Opening and corner | `{"opening":"entry","side":"s","cm":114}` | South end of the opening to the south corner on the same wall |

`gapMeasures(plan, room, state)` uses the current outer dimensions,
orientation and position of each piece. It returns world endpoints,
`model` in centimetres and `difference` from the source. If two pieces
no longer face each other across that span, both values are null.
A footprint or open door in the span sets `blocked`. Furniture
measurements describe rectangles at floor level. They cannot establish
a safe passage or certify a physical fit.

**Raum und Maße** compares the numbers with the drawing. The focused
plan shows up to four live distances. Selecting a piece filters the
lines and shows its values in all room views. While dragging, only
the preview changes. A valid drop uses the normal design history.
Check `inspect` for differences and for occupied spans before ordering.

If the source shows which way an interior door opens, add a `swings`
entry in the room that receives the leaf. Identify the door by `opening`.
Use `hinge` set to `start` or `end` in the opening's offset direction.
Reserve its entire square sweep with a `clear` constraint. See the foyer
in `examples/walkup.json`. The plan shows the arc. Walkers encounter
the open leaf. Omit the swing when its direction is uncertain.

### Evidence and finishes

Mark an estimate with `provisional: true`. The optional area is descriptive.
It does not scale or certify the drawing. A `building` supplies the formatting
locale, two-decimal currency, region, typology and chronological layers.
A layer records its year, scope, evidence, note and finishes. Later layers
override only the named finishes in the rooms they cover. Omit unsupported
dates. Keep unmeasured geometry and design assumptions explicit. The three
lighting settings compare appearances. They do not predict solar exposure.

An optional `start` specifies room, x, z, yaw and pitch. Angles use radians.
Zero yaw looks north. Positive yaw turns west. Positive pitch looks down.
The walking eye is 154 cm above the floor. The engine reconstructs a seated
eye from the chosen seat. A blocked start fails validation. Without a start
the first visit opens the style rounds. The saved workspace takes precedence.

For a tall screen, `start.portrait` can set a different `yaw` and `pitch`.
Supply both angles. The room and standing point stay the same. The
browser picks the framing once when starting a new view. Turning the
device preserves the current camera. Use
`firstWorkspace(plan, {portrait: true})` to check the tall framing.
Test a first visit in both orientations, then turn the device and
reopen the tab to verify that the saved direction wins.

Use the latest documented dimensions. Distinguish a proposed furniture
layout from measured walls. An opening on an inferred wall stays provisional.
An optional `figure` describes a local set of coloured primitives for a
mirror. The renderer hides these from the direct view and omits the
reflection when the device cannot support it or the user turns it off.

## Decisions and money

A design stores three independent image choices, placements, selected
quantities, unit price overrides, delivery cost and a budget. A plan provides
four candidate layouts. The third round proposes the layout with the same
index. Preserve user placements when a proposal would replace a custom edit.
Positions snap to 5 cm while dragging. The directional buttons move 10 cm.

A catalog item names one target and one decision group. Offer at most four
useful alternatives per group. Vary form, use or material. A swap replaces
only that group and parts included in the replacement. Use `requires` to
identify additional groups and `includes` to prevent double charging. Group
references must be acyclic. A selected body can replace the footprint.
Flag a model's source and approximations in `model.basis` and
`model.description`. Link only to reviewed HTTPS destinations.

Use integer hundredths of the selected currency throughout. A null delivery
cost keeps the total provisional. Zero means no extra charge. The budget
remainder subtracts goods and known delivery cost. The starter and up to
three alternatives are editable shopping suggestions. Validate mixed
choices, related product pairs, door access, actual finishes under the same
light, and measured fit before ordering. The validator checks obvious
overlaps, clear zones and thresholds. A `check` zone reports advice.
Site measurements, installation and permissions remain separate checks.

### Secondhand choices

For a potential handover, set `reuse: true`, `price: null` and a neutral
`store` description. Omit `url`, `pickup`, `offer`, `starter` and all
preset basket entries. Use `model.basis: "estimated"` for an approximate
shape. Record what still needs measuring in `note`. Choosing a piece
never confirms its availability. **Gebraucht** filters the shopping list
and the selection also appears on the plan and in the room. These items
stay out of model comparisons and price-limited search results.

Until someone supplies their own unit price, the item's `unit` and
`sum`, the quote's `total` and the budget's `remaining` are null.
`unpriced` counts unresolved lines and `subtotal` adds the known amounts
including any specified delivery. A personal zero is an explicit free
handover. Clearing the override reopens the question.

To change the shortlist without losing a saved choice, append a product
with `supersedes` set to the earlier ID in its group. Keep the old row
unchanged. Use one replacement per earlier ID and no chains, search
offers or replacements of preset choices. `currentCatalog(plan)` lists
current options. `visibleCatalog(plan, state, shared)` also preserves
an earlier selection within the four visible options.

### Furniture shapes

For a `sectional` or `soft-corner` sofa, give the main body as
`size: [width, depth, height]` in centimetres. For example, use
`model.chaise: {"side":"left","width":68,"depth":136}`.
Stand facing the seats to identify the side. Measure the full depth
from the back of the sofa to the end of the longer seat. Keep the
main body's centre as the plan anchor. `footprints(item)` returns
both occupied rectangles after rotation. The space between the longer
seat and the opposite arm stays usable.

Other supported body shapes include `lower-shelf` for a coffee table,
`drop-end` for a dining table, `slat-chair`, `task-chair`,
`pedestal-desk` and `cube-shelf`. Supply the item's own size.
Check the model against the available references and verify both
the approach and the sitting position.

An owned item keeps its furniture ID and has no starter charge. To offer
a set of chairs, use one chair as the product target. List the other chair
IDs in `companions` in the same room and order for all variants. Set
`multiple` to true. The basket charges the unit price for each chair.
The first unit changes the target. Each additional unit changes the next
companion until every planned seat has a model. Extra units affect the
price only. Unassigned seats retain their base shapes.

Set `alignBack: true` to retain the back edge when a model's depth changes.
A movable single product with `size` and a body model can also specify a
`placement` with `x`, `y` and `turn`. Use it for a position the new
shape requires. A saved placement or a layout takes priority, followed
by the product position and then back alignment. Check the fit in
each supplied layout, including an empty basket.

An extendable table has an `extension` in centimetres, ordered by width,
depth and height. In a saved placement, `extended: true` selects this size.
Omit the field for a folded table. The shape changes around the centre.
The plan, scene and clearance checks all use the current footprint.
Selecting a replacement body folds the table and applies the new model.

Surfaces let a plan offer paint, lighting, window coverings and rugs. Use
`fixed` for existing, unavailable changes, `confirm` where permission or
installation needs checking and `reversible` for removable choices. The
window or wall, rug envelope and electrical ratings still need review.

The shopping view shows a single card for a decision group. Use one group
for all substitutes at a position. A frame, mattress and slats may share
one target but have different groups and model parts. The first visible
row shows the current choice if it matches the filters. An excluded
choice remains in the basket. Opening variants never changes the design.
The workspace may include an array of expanded group IDs. Old workspaces
without the array still restore their product details and scroll anchors.

The shopping view groups identical labels and shop links within a card.
It draws small sketches locally from the shape, colour and size in the
model. A desk sketch omits the computer. Standalone lights and appliances
use their own geometry. The lighting samples and paint chips illustrate
colour. They do not predict a measured room response. Generic symbols
remain available for missing models or unsupported graphics.

### Light in the room

A window or glazed exterior door admits light from the sky.
A larger visible opening gives a surface more light. Sills limit
the view of the sky near the floor. A lined curtain lets in less
light than a sheer one. Switch the fabric without changing the
camera to compare their effect on the opposite wall.

The walk and the cutaway use the same positions for furniture,
lights and windows. A room can have a ceiling fixture and one
task light. The lamp follows the first desk, counter or floor
lamp in the room. When a bulb is selected, its colour and lumen
rating affect the room. The cutaway softens the contrast to keep
small pieces legible. Contact shadows follow the current placement.

The renderer samples a grid of up to 128 by 24 by 128 cells.
For plans wider or deeper than 34 metres or with indoor ceilings
above 7.2 metres, it uses simpler lighting in the current room.
Lighting can help compare choices. It cannot confirm an exterior
view, illuminance, solar hours or a fabric's optical properties.

### Search offers

Give all items in a discovery group an `offer` with the same `category`.
Include a distinct `sku`, `terms`, a short `summary`, a `shipping` statement,
the date `checked` as YYYY-MM-DD and HTTPS `sources`. Keep `price` in minor
currency units. A `pickup` URL identifies a place to check availability.
It gives no inventory guarantee. Unknown delivery stays outside totals.
Use support dimensions for the base and `model.dimensions` in width, depth,
height order for a `screen` on a TV unit or a `brewer` on a kitchen unit.
A TV unit can also carry a separate `audio` decision. Choose `soundbar`
or `stereo-pair` and supply a color. Enter the size of one enclosure in
`model.dimensions`. For a pair, enter the price of the complete set once.
The validator checks every stand with every screen and the default display.
Allow at least 1 cm spare depth for a bar or 2 cm spare width for a pair.
Check cable bends, controls and sightlines against the actual hardware.
The grouped inspector can switch between decisions on one support.

The browser searches this catalog locally. The saved workspace can include
a group and product IDs. It omits free text. Inspecting an offer does not
change the plan, basket or ballot. Once selected, the group is available
in shopping. A replacement keeps one line for that decision.

## Agent operations

The CLI emits JSON on success and a nonzero exit code on failure. Use
`--project FILE` with each of these commands.

| Command | Additional flags | Effect |
| --- | --- | --- |
| `validate` | None | Check the file and report placement warnings |
| `read` | None | Return the validated document |
| `scene` | None | Project the initial design for a renderer |
| `import` | `--input FILE --access edit` | Validate and create a new project |
| `export` | `--output FILE` | Write the current bytes to a new file |
| `preview` | `--input FILE` | Compare files and report both SHA-256 digests |
| `apply` | `--input FILE --access edit --expected HASH --proposed HASH --backup FILE` | Check both digests, save original bytes, replace atomically |

Use a regular UTF-8 JSON file up to 1 MiB. Keep a single writer in a trusted
directory. Resolve a leftover lock by establishing the prior writer's
status and reviewing the current bytes and backup. A restore is another
preview and apply. The [skill](../skills/space-designer/SKILL.md) runs that
round trip with a temporary copy. These commands do not change ballots.

In a source checkout import from `./src/index.mjs`. In a release import from
`./api.mjs`. Both expose the same functions. This example uses the release.

```js
import {openProject, initial, order, projectScene} from './api.mjs'
const project = openProject({file: 'examples/studio.json'})
const plan = project.read()
const design = order(plan, initial(plan), 'graphite', 1)
const scene = projectScene(plan, design)
console.log(scene.quote.total, scene.furniture.find(item => item.id === 'work').size)
```
