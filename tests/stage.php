<?php
declare(strict_types=1);

use SpaceDesigner\Studio;
use Stage\Http\Application;
use Stage\Http\Request;

require $argv[1];
require __DIR__ . '/../integrations/stage/Studio.php';

$app = new Application(new Studio());
$root = __DIR__ . '/../dist/demo/';
$count = 0;
foreach (glob($root . '*') as $file) {
    $request = new Request('GET', '/space-designer/' . basename($file));
    $result = $app->handle($request);
    if ($result->status !== 200 || $result->body !== file_get_contents($file)) {
        throw new RuntimeException('Bad demo asset ' . basename($file));
    }
    $count++;
}
if ($count !== 29) {
    throw new RuntimeException('Unexpected file set');
}
foreach (['plan.json', 'private.sqlite', 'api/me', 'other.js', 'room-12.webp'] as $name) {
    if ($app->handle(new Request('GET', '/space-designer/' . $name))->status !== 404) {
        throw new RuntimeException('Unlisted path available');
    }
}
if ($app->handle(new Request('POST', '/space-designer/studio.json'))->status !== 405) {
    throw new RuntimeException('Unsupported method');
}
echo "Stage demo, 29 assets, five unavailable paths and read-only routing passed\n";
