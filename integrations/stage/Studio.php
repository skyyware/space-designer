<?php
declare(strict_types=1);

namespace SpaceDesigner;

use RuntimeException;
use Stage\Http\Idea;
use Stage\Http\Response;
use Stage\Http\Route;

final readonly class Studio implements Idea
{
    private const ROOT = __DIR__ . '/../../dist/demo/';
    private const PREFIX = '/space-designer/';
    private const TYPES = [
        'html' => 'text/html; charset=utf-8',
        'js' => 'text/javascript; charset=utf-8',
        'json' => 'application/json; charset=utf-8',
        'css' => 'text/css; charset=utf-8',
        'woff2' => 'font/woff2',
        'jpg' => 'image/jpeg',
        'webp' => 'image/webp',
        'svg' => 'image/svg+xml',
        'txt' => 'text/plain; charset=utf-8',
    ];

    public function routes(): array
    {
        $files = [
            'index.html', 'app.css', 'app.js', 'walk.js', 'desk.js', 'icon.svg', 'sans.woff2',
            'studio.json', 'licenses.txt', 'wooden_floor_02.jpg', 'wooden_floor_02_normal.jpg',
            'rough_linen.jpg', 'rough_linen_normal.jpg', 'white_oak_veneer.jpg',
            'concrete_pavement.jpg', 'white_plaster_02.jpg', 'white_plaster_02_normal.jpg',
        ];
        for ($i = 0; $i < 12; $i++) {
            $files[] = sprintf('room-%02d.webp', $i);
        }
        $routes = [];
        foreach ($files as $name) {
            $file = self::ROOT . $name;
            if (!is_file($file) || is_link($file)) {
                throw new RuntimeException('Build the studio demo first.');
            }
            $type = self::TYPES[pathinfo($file, PATHINFO_EXTENSION)];
            $routes[] = Route::get(self::PREFIX . $name, static function () use ($file, $type): Response {
                $body = file_get_contents($file);
                if ($body === false) {
                    throw new RuntimeException('Missing demo asset.');
                }
                return new Response($body, 200, [
                    'Content-Type' => $type,
                    'Content-Security-Policy' => "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
                    'X-Content-Type-Options' => 'nosniff',
                    'Referrer-Policy' => 'no-referrer',
                ]);
            });
        }
        return $routes;
    }
}
