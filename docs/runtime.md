# Space Designer

This archive contains a prebuilt Node.js application, a standalone demo,
two fictitious projects, the v1 schema, a JavaScript API and an agent skill.
Use Node.js 22.13 or later with built-in SQLite. No package install is needed.

Verify the downloaded release against the digest from the trusted release
record. For version 1.16.2, start in the download directory and run

```sh
shasum -a 256 -c space-designer-1.16.2.tar.gz.sha256
tar -xzf space-designer-1.16.2.tar.gz
cd space-designer
node bin/space.mjs validate --project examples/studio.json
node bin/space.mjs scene --project examples/walkup.json
node bin/space.mjs demo --port 8080
```

Open the printed links in separate browser profiles. Stop the temporary
demo with Ctrl+C. Keep the links private. For persistent use, follow
[hosting](docs/hosting.md). Only `demo/` is a standalone website. It stores
a fictional draft in the browser and has no votes or owner role.

By default the server requires an invitation. Operators can offer
[direct entry](docs/hosting.md#direct-entry-with-a-separate-plan) with
a separately reviewed plan. Anyone with the site address can see that
plan. Each browser receives its own workspace, outside the group.

If the connection drops while saving a private edit, the browser
[checks the saved revision](docs/hosting.md#interrupted-edits).
If saving pauses, choose **Neu laden** and check the saved draft.

The owner can publish a reviewed web snapshot only if an operator enables
the exact plan. See [the opt-in and withdrawal rules](docs/hosting.md#optional-web-tour).

The invite app includes a personal album. Its camera works without a
provider. The optional gallery and image service are installation inputs.
Search in **Einkauf** uses the project's catalog on the device.
The [optional chat tab](docs/hosting.md#chat-visibility) stays hidden in
both demos and in installations without a confirmed chat connection.
With a connection, the model compares up to four reviewed catalog
items. Only the participant can put a recommendation in the basket.

When a plan includes secondhand options, choose **Einkauf** and
**Gebraucht**. Open **Details** to record a personal unit price.
The basket shows what is still unpriced. Choose **Im Raum** to
check a selected piece in place. The plan and 3D view use the same
dimensions, including both parts of a corner sofa.

The [optional desk computer](docs/hosting.md#optional-desk-computer)
opens from a seated first-person view. Press G to open and Escape to
return to the same seat.

Follow the [skill](skills/space-designer/SKILL.md) and
[plan guide](docs/plan.md) for data work. Import the API from `./api.mjs`.
See [the source](https://github.com/skyyware/space-designer) for tests and
the optional Stage integration. Retain the [license](LICENSE) and
[asset notices](docs/assets.md).
