from gzip import GzipFile
from hashlib import sha256
from io import BytesIO
from json import loads
from pathlib import Path
from re import fullmatch
from tarfile import TarFile, TarInfo

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
version = loads((root / 'package.json').read_text())['version']
if not fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version):
    raise ValueError('Expected a stable version')

files = {name: root / name for name in [
    'LICENSE', 'skills/space-designer/SKILL.md', 'schema/project-v1.schema.json',
    'docs/plan.md', 'docs/hosting.md', 'docs/assets.md',
]}
files['README.md'] = root / 'docs/runtime.md'
for name in ['bin/space.mjs', 'api.mjs', 'examples/studio.json', 'examples/walkup.json']:
    files[name] = dist / name
assets = {
    'app.css', 'app.js', 'walk.js', 'desk.js', 'icon.svg', 'index.html', 'sans.woff2', 'licenses.txt',
    'concrete_pavement.jpg', 'white_oak_veneer.jpg',
    *(f'room-{n:02d}.webp' for n in range(12)),
    *(name + kind + '.jpg' for name in ['white_plaster_02', 'wooden_floor_02', 'rough_linen']
      for kind in ['', '_normal']),
}
for folder in ['public', 'demo']:
    expected = assets | ({'studio.json'} if folder == 'demo' else {'space-designer.jpg'})
    if {item.name for item in (dist / folder).iterdir()} != expected:
        raise ValueError('Unexpected asset set in ' + folder)
    for name in expected:
        files[folder + '/' + name] = dist / folder / name
for name in ['examples/studio.json', 'examples/walkup.json', 'demo/studio.json']:
    profile = loads(files[name].read_bytes())
    if not all(layer['evidence'] == 'synthetic' for layer in profile['building']['layers']):
        raise ValueError('Only fictional profiles belong here')
    if not all(p['url'].startswith('https://example.org/') for p in profile['catalog']):
        raise ValueError('Use fictional stores')

out = BytesIO()
with GzipFile(fileobj=out, mode='wb', mtime=0) as compressed:
    with TarFile(fileobj=compressed, mode='w') as archive:
        for name, source in sorted(files.items()):
            if source.is_symlink() or not source.is_file() or source.resolve() != source:
                raise ValueError('Expected a regular file for ' + name)
            data = source.read_bytes()
            info = TarInfo('space-designer/' + name)
            info.size = len(data)
            info.mode = 0o755 if name == 'bin/space.mjs' else 0o644
            archive.addfile(info, BytesIO(data))
filename = 'space-designer-' + version + '.tar.gz'
data = out.getvalue()
checksum = sha256(data).hexdigest() + '  ' + filename + '\n'
with (dist / filename).open('xb') as target:
    target.write(data)
with (dist / (filename + '.sha256')).open('x') as target:
    target.write(checksum)
print(checksum.strip())
