# Hosting one installation

Use a dedicated private directory and HTTPS origin per installation.
Keep one plan and SQLite file for the group. Optional direct entry needs
a separate plan and database. Give the service read access to the release
and plans plus write access to its state directory. Keep installation data
outside web roots, archives, build inputs and Git. Run one writer. The runtime binds to
IPv4 loopback and serves only named browser assets and the application API.

The HTML entry point, API responses, health checks and errors use
`private, no-store`. Only the packaged scripts, styles, font, images
and license file have a content tag. Browsers must revalidate them
before reuse, except for the anonymous preview image, which can stay
in a shared cache for one hour. Keep installation content out of the
asset directory.

## Initialize once

From the unpacked release set `DATA` to an existing private directory,
`PLAN` to the approved plan and `ORIGIN` to the exact HTTPS origin without
a trailing slash. The following example uses a reserved domain.

```sh
umask 077
set -C
ORIGIN=https://rooms.example.org
node bin/space.mjs validate --project "$PLAN"
node bin/space.mjs init --origin "$ORIGIN" --state "$DATA/state.sqlite" > "$DATA/first-links.json"
SPACE_REVISION=v1.16.2 node bin/space.mjs serve --origin "$ORIGIN" --port 8080 \
  --project "$PLAN" --state "$DATA/state.sqlite"
```

The example requires POSIX shell redirection. Store the two links separately
in approved secret storage. Never put them into a shared log. The owner
link grants control over the final decision. The guest link allows a new
participant to choose a display name. Names do not establish identity.
A personal recovery link grants access to one draft. Creating a replacement
invalidates the previous recovery link.

Forward the entire origin to the local port through a trusted TLS proxy.
Overwrite client-supplied `X-Real-IP` at that boundary. Preserve the browser's
Origin, cookies, response headers, same-origin paths and request bodies.
Avoid logging cookies, request bodies and query strings. Serve no third-party
scripts. Never expose the database, plan path or service port. A fresh
browser shows the invitation screen by default. With direct entry enabled,
the root URL opens the visitor workspace. Check `/health.json` for the expected
revision and verify that `/api/v1/project` and `/api/results` reject anonymous
access. Test an authorized interaction in an isolated fixture as well.

If an authorized browser review overlay needs an embedded stylesheet,
`SPACE_REVIEW_STYLES=1` permits inline style elements on the HTML shell at
`/`. The default disallows them. This option leaves the script, frame,
origin, API and file policies unchanged. Verify the served headers and the
specific review tool separately.

## Participants and updates

The invitation travels in the URL fragment. The client removes the fragment
and exchanges it over a same-origin JSON POST. Session cookies on HTTPS use
Secure, HttpOnly, SameSite Strict and a 90-day lifetime. The server stores
digests for invitation and session tokens. The selected display name,
design, ballot and view are private application data. Apply a retention
policy and protect the disk and backups. Invitations are bearer credentials.
A visitor with the shared invitation can choose any valid display name.

Only a guest's submitted ballot reaches the results list. Later edits do
not revise the ballot until the guest votes again. Withdrawal removes it.
Only the owner can load a suggestion into the owner draft and confirm a
final snapshot. A guest has no write route to that draft.

### Direct entry with a separate plan

By default a browser without an invitation sees the invitation screen.
For an installation where **anyone who knows the URL** may design a room,
prepare a separate plan specifically approved for that audience. Review
all of it, including geometry, locations, opening positions, product
links, labels, artwork and evidence. The visitor receives this entire
file as data. A hard-to-guess hostname and noindex provide no secrecy.

Validate the reviewed file, compute the SHA-256 of its exact bytes and
place it beside the database as `visitor-<digest>.json` with mode 0600.
Set `SPACE_VISITOR_PLAN_SHA256` to the 64 lowercase hex digits and
restart the service. A missing or different file prevents startup.
An optional desk pair must exist in both plans.

The root page checks `GET /api/me` first. An existing visitor, guest
or owner can return in a fresh tab without another admission. Only a
401 on that route allows a direct visit to start a visitor workspace
with a same-origin `POST /api/enter` and an empty JSON object.
If the connection drops while opening the profile or project, the
browser can repeat that read once. After an interrupted admission it
checks for a session. If none arrived, select **Zur Wohnung** to try
again. The browser never resubmits an admission automatically.
The HTML response and link previews create no participant on their own.

After a catalog update or a profile change, an open tab can receive
a 409 when it checks the profile. The tab clears the old view and stops
writing. On a site with direct entry, select **Zur Wohnung** to open
the current profile at the root URL. A valid session keeps its saved
design. Use a personal recovery link only to reopen the specific draft
it belongs to. A different session cannot keep writing from the old tab.

An invitation still prompts a new group member for a display name.
A visitor can keep a personal recovery link and use a private 3D album.
Visitors have no access to group membership, voting, gallery, image
jobs, shared media, final decisions or the web publishing controls.
This feature never publishes a participant's draft.

Keep `visitors.sqlite` and its backups separate from the invitation
database. A database identifier protects against accidental exchange.
Sessions last 90 days. The visitor store allows 2,000 participants
and 600 photos. Expired blank workspaces without a recovery link
are reclaimed during admission. Establish a retention policy for
saved designs, links and media before opening a public deployment.
Unset the digest and restart to stop visitor access. Keep the separate
database for authorized recovery. A different plan needs a compatibility
check against this database as well as the main one.

### Interrupted edits

The browser checks the server after a connection loss during an
ordinary, unshared edit. If the next revision already contains the
requested change, the browser uses it. It can repeat the write once
when the same session, role, plan, revision and previous draft still
match. The original revision check applies on the server.

A conflict or a second interruption pauses saving. Reload and inspect
the saved state before editing again. Votes, withdrawals, live updates,
sharing and final decisions never use this retry.

An edit and a change of view can reach the server out of order.
For example, adding an item may finish before the server receives
the preceding catalog filter. If the server rejects that older view,
the tab waits for its own pending edit. It can save the current view
once the edit advances the same draft and the other view checks pass.
The tab never repeats the edit to restore a view. A newer view from
another tab still takes precedence.

### Chat visibility

Leave `SPACE_CODEX_CHAT_SOCKET` unset unless the installation has
an approved Codex chat adapter. Supply its absolute Unix socket path
in a protected directory. The socket must deny access to others.
An authenticated `/api/me` request checks readiness with a bodyless
`GET /v1/space-designer/capabilities`. The adapter must report its
current connection as JSON within 500 ms, using at most 1024 bytes.

```json
{"version":1,"private":true,"codexChat":true,"catalogAdvice":true,"active":true}
```

The browser receives only `chatActive` for this check. Version 1.16.0
renames the former `codexChatActive` field on `/api/me`. Deploy the
client and server together. The adapter protocol stays at version 1.
Missing or invalid responses hide **Chat**. An image service alone
cannot enable it. The app checks on entry, before opening or using
the tab, after returning to the page and every 30 seconds while
enabled and visible. Going offline hides the tab. A saved chat
opens in **Einkauf** when chat is unavailable.

An adapter that only reports status stays hidden. Confirm a real
model response under the adapter's dedicated service identity before
advertising readiness. Keep account login and model credentials outside
the installation assets. Disable tool access and history. Only enable
chat for catalogs whose product names, dimensions and prices may be
sent to the model. This applies to the invitation and visitor plans.

**Einkauf** always searches locally. **Chat** starts with an empty
search field. Only after submission does the browser match the question
to reviewed products and at most four predefined priorities.
The wording stays in the current tab. `POST /api/chat` takes a fresh
UUID v4 in `id`, one to four distinct `ids` from one decision and
`priorities`. The server builds the comparison from the base catalog
and sends JSON to `PUT /v1/space-designer/advice`. For example

```json
{"version":1,"currency":"EUR","priorities":["compact"],"products":[{"name":"Folding table","dimensions":"80 × 60 cm","price":6500}]}
```

Prices use hundredths of the currency. The supported priorities are
`value`, `compact`, `comfort`, `simple`, `durable`, `milk`, `quiet` and
`versatile`. The adapter must return HTTP 200 and JSON within
50 seconds and 4 KiB. Use a one-based product index and plain text.

```json
{"choice":1,"advice":"The folding table takes up little space."}
```

The session can read `GET /api/chat/<id>` while waiting. Replies are
`waiting`, `failed` or `ready`. Results expire from memory after three
minutes. Replaying the same ID in that window reuses the request.
The service admits two concurrent jobs, one per session, with a limit
of four per minute per session, eight per minute per source and 120
per rolling day per process. A restart resets these limits. Use
provider-side spending controls. The model cannot change a basket,
open a URL or publish a suggestion. A saved view remembers the active
tab. The browser ignores older Chat matches on restore and omits them
on save. Catalog searches still resume in **Einkauf**. Basket items and
filters keep their own state. Clearing Chat or leaving the tab discards
any pending reply.

### Invitations and shared designs

Use one group database per installation and one session per browser profile.
Two separate joins create two participants, even with the same display
name. A personal recovery link restores the original participant. Treat
names as labels. A shared invitation cannot prove one account per human.

Only authenticated invitees can open the group or a visit. Requests
include the active session stamp. Writes also check origin and revision
where relevant. Keep the plan and project key stable during a test.

- `GET /api/group` reports the user's own sharing state, shared designs
  and product counts. It only lists names for voluntarily shared designs.
- `POST /api/group/propose` and `/api/group/vote` accept a catalog
  product ID and an explicit active flag. No free text or URLs are
  accepted. Only the current vote in a decision group counts. Proposals
  and votes do not write to anyone's draft.
- `POST /api/group/share` takes the current draft revision, sharing
  version, confirmation and mode. Choose `private` to revoke, `snapshot`
  to freeze the current design or `live` to publish saved changes to
  the group. An active live save must include its current share ID in
  `live`. An old editor cannot unknowingly update a new live share.
- `GET /api/group/<id>` returns a read-only projection of choices,
  placements and product quantities. A visitor uses a separate camera.
  Owner ballots, budgets, personal prices, shipping, media and searches
  are excluded. The viewer checks the version while visible and again
  on return. A revoked or unreachable visit closes. Copies already seen
  by a recipient cannot be recalled.

Use an isolated database to test two guests, the owner and an anonymous
session. Confirm one vote after a change, watch a live object move,
withdraw access and check the visitor's own draft. A plan change hides
shares, proposals and product votes scoped to the earlier plan digest.
Include the group tables in database backups and your retention policy.

### Optional web tour

Leave `SPACE_WEB_PROJECT_SHA256` unset for private deployments. A group
invitation, a group share and a vote never enable the public route.
The built-in demo and static export omit it. To allow a rights holder to
review a public snapshot, use an installation approved for that purpose.
Review the geometry and products for identifying details first. The
shape of rooms and openings alone can identify a property.

In the extracted package, compute the key of the approved plan. This
hash uses the parsed project, including property order, without the
file's formatting. The source checkout exports the same functions
from `src/index.mjs`.

```sh
node --input-type=module - "$PLAN" <<'JS'
import {openProject,projectKey} from './api.mjs'
console.log(projectKey(openProject({file:process.argv[2]}).read()))
JS
```

An operator may set `SPACE_WEB_PROJECT_SHA256` to that exact key in
the service environment. A missing or mismatched key disables the
interface and endpoints. The owner still needs to open **Öffentlich im
Web** in the profile, review their own projected rooms, confirm the
rights and press **Öffentlich freigeben**. The server binds the review
to the owner's session, draft and publication versions for ten minutes.
It accepts one current review and never accepts a scene from the browser.

The projection contains relative geometry, neutral object and room
labels, visible forms, finishes and palette indices. It excludes original
identifiers, text, links, avatars, photos, plans as files, viewpoints,
costs and participant data. The anonymous URL `/show-<id>` displays
this frozen scene. The viewer fetches `/api/web/<id>` once without
credentials and checks the link with HEAD requests while open. The
page and scene use `no-store` and disallow indexing. These headers
cannot prevent forwarding, screenshots or saved copies.

The owner can switch off the link in the same profile. A new approved
publication has a fresh URL and retires the previous URL. Withdrawal
invalidates both routes and closes a connected viewer. Revoke active
links before changing the service opt-in or restoring a backup. Turning
off the service option alone preserves the previously approved snapshot
in `web_tours`. Re-enabling the same plan may make it available again.
Limit access log retention and protect public link paths accordingly.

### Saved views

The app keeps the design and view revisions separate. It saves the camera,
selected item, section, filter and scroll landmarks as the user works. An
authenticated session can resume using its own current local copy or the
latest compatible server copy. A changed project invalidates the old view.
A conflicting edit requires a reload. A browser may require a gesture for
fullscreen or pointer lock. If the browser drops fullscreen first, the
in-page view stays expanded. **Fortsetzen** can request fullscreen again.
Escape in the page or the exit control closes that view. Undo history is
limited to the current session.

To replace a compromised invitation run `node bin/space.mjs rotate` with
`--role guest` or `--role owner`, plus `--origin` and `--state`. Direct the
output to a new protected file. This invalidates every session and recovery
link for that role. Rotation does not reassign existing guest drafts by name.

Before updating, retain the previous release, plan, identity and a consistent
state backup. Stop or isolate writes while copying SQLite. Validate the new
plan against a copy of the state first. Incompatible saved designs stop
startup. Keep the existing state on a compatible upgrade. Record the served
revision and verify the changed interaction. If rollback is needed, confirm
the target still runs your change before restoring the previous release and
compatible plan. Preserve newer participant data. Never initialize over it.

### Change a plan with active drafts

1. Review the old and new object IDs. Reuse an ID only for the same
   position or product. List every retired product ID. Keep the currency.
2. With writes stopped, open a copy of the database with Node's
   `DatabaseSync`. Enable foreign keys and disable trusted schema.
   Call `prepareRevision(db, oldPlan, newPlan, retiredIds)` from the new
   API. Use the validated plans and an empty array if no products retired.
3. Check the result with `checkSaved(db, newPlan)`. A missing confirmation,
   an incompatible vote or an incompatible final design stops the change.
   Check any new limits on routes, budgets and available products.
4. Repeat on the unchanged live database under the same lock. Switch
   releases only after the checks pass. Rerunning the same preparation
   preserves the original rows. Recheck compatibility before any rollback.

Preparation records a view of each affected draft for the new plan and
revision. It moves personal offsets with their base objects. The profile
lists retired purchases and positions that need review. The previous draft
remains until that participant saves a change. Old tabs must reload.
The first view of changed geometry uses the installation's starting camera.

### Extend the catalog while keeping visits

For an additive change on the same installation, use
`prepareRevision(db, oldPlan, newPlan, [], {extend:true})` under the
same checks and lock. This accepts appended products without starting
quantities, new reversible surfaces without a base model and drawing
annotations on previously unannotated rooms. A room with an existing
drawing can also receive its first `gaps` list. An existing `start`
can receive its first `portrait` angles. Editing or removing these
values later requires a reviewed revision. Keep all earlier data,
order, geometry and starter choices unchanged. Check new swings for
clearance.

The extension keeps invited visits, shared snapshots, proposals, votes,
albums, pending adjustments and valid saved views in the existing group.
A new project digest invalidates previous tabs and public tour approval.
The operation rejects independent histories. Never use it to merge
installations. Before a downgrade, run `checkSaved(db, oldPlan)` with
both the current and target APIs. A newer vote or shared product alone
can prevent a safe return even after someone empties their basket.

Keep a direct visitor's design separate during a catalog extension.
Review the entire visitor projection and pin its exact bytes. Omit
the source of private handovers from the visitor file. The model adapter
rejects comparisons containing any `reuse` item.

When the visitor projection changes, prepare the separate visitor
database with its own old and new plans. Test a copy first. Confirm
the visitor database identity, saved choices, view and rollback
compatibility under the release lock. Repeat the checks on the
installed version. Using only the invited group's migration leaves
visitors with a new view scope.

## Pictures

The invite app stores normalized JPEGs in the installation database.
Capture binds a request ID, camera, projection and reference to the saved
design revision. A stale revision fails. A repeated request with the same
content returns the same record. Editing while a job runs leaves that
reference unchanged. Limit each participant to 32 pictures and the
installation to 600. Include this data in storage and retention planning.

The author can share a finished image with current invitees. They receive
the image without the source metadata, author, camera or design. The
image itself may reveal details. Review it before sharing. Withdrawal
blocks new requests. A previously downloaded copy can survive withdrawal.
Only the author can access a separate generation reference. Images and
thumbnails use authenticated routes with private, no-store responses.

For a curated album put a mode 0600 regular file named
`series-<sha256>.json` beside the database. Set `SPACE_GALLERY_SHA256` to
that lowercase digest. Verify both the digest and content before enabling
the release. A gallery is a JSON object with `version` 1 and `items`. Each
item needs a unique `id` starting with `view-`, a plan `room` ID, a `label`,
a `note`, and base64 `image` and `thumb`. Use baseline RGB JPEGs without
metadata, up to 2,500,000 and 280,000 bytes respectively, at most 2304 px
per edge and four megapixels. The file limit is 32 MiB and 48 items.

### Optional managed image service

Leave `SPACE_IMAGEGEN_SOCKET` unset to save only 3D captures. This package
includes a client for an operator-provided adapter. It provisions no
account, credentials, worker or provider access. Enable it only with an
approved, private, per-installation Unix socket and image processing terms.
Use a protected directory and no world access. Never expose the socket
or a model command line in the browser.

The adapter answers JSON under `/v1/space-designer`. A GET to
`/capabilities` must return version 1 with `imagegen`, `private` and
`idempotent` set to true. A PUT to `/jobs/<uuid>` accepts a fixed
`recipe` and a base64 JPEG `reference`. Only that image and the fixed
instructions go to the renderer. A GET on the same path reads status.
Both return HTTP 200, the matching `id` and a `phase` of `queued`,
`rendering`, `ready` or `failed`. The ready response includes `image` in
the same baseline JPEG format as a gallery image. Deduplicate PUT by ID
even after a connection loss. Keep job status available across reloads.

The client reconciles pending jobs while open or on return. A failed
render requires an explicit retry. The server allows one pending render
per person, eight attempts per person and 80 per installation per UTC day.
Test the disconnected path and the adapter separately. A fixture proves
the protocol only. Verify provider access and output on the intended host.

## Optional desk computer

Set `SPACE_DESK_PLAY=work:seat` for the included studio, or substitute
the plan IDs of a desk and a chair in the same room. The chair should
face the monitor with room to approach from the side. Check it in
each layout. A missing or mismatched object pair fails startup. Leave
the variable unset to omit the controls.

Only the person using their own draft gets the shortcut. Visitors,
anonymous tours and the standalone demo have no interactive computer.
The browser loads the game bundle on demand. A round runs locally
and has no access to the server's state. Closing the tab ends the game.
The workspace still restores the last saved seat and camera.

All three games render locally and support keyboard and touch.
Sound starts off when the computer opens.
Test two-finger driving, switching the target lane, building a
complete production line, playing again and returning to the room.
Running out of materials should explain what is missing and spend
nothing. Closing the computer releases input and audio.

## Link previews

The HTTPS server adds [Open Graph](https://ogp.me/) fields to the
anonymous HTML at startup. The configured origin determines both URLs.
The image at `/space-designer.jpg` is a public 1200 × 630 illustration.
The same metadata appears for signed-in and anonymous visitors.
Keep credentials in URL fragments. Use the root URL without a fragment
to test a preview. Neither a request host header nor a participant's
project title, plan, artwork or details may affect it.

Check the source HTML with JavaScript disabled and decode the image
without cookies. The HTML stays non-cacheable and non-indexable.
Only the promotional JPEG permits shared caching. Loopback HTTP and
standalone demos omit installation-specific preview tags.

## Static demo with Stage

After `npm run build` in the source checkout, load
`integrations/stage/Studio.php` in a PHP 8.4+ application using
[skyyware/stage](https://github.com/skyyware/stage). Register
`new SpaceDesigner\\Studio()` with `Stage\\Http\\Application`. Open
`/space-designer/index.html`. This optional adapter exposes only the
allowlisted, fictitious files from `dist/demo/`. It has no account API.
The demo stores a draft in local storage on its origin. Keep it separate
from private deployments. Check route behavior with
`php tests/stage.php /path/to/vendor/autoload.php`.
