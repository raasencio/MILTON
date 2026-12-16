import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const read = path => readFile(new URL(path, import.meta.url));
const manifest = JSON.parse(await read('../manifest.webmanifest'));
const root = 'https://raasencio.github.io/MILTON/';
const manifestUrl = new URL('manifest.webmanifest', root);

test('mantiene el alcance y los recursos instalables dentro del subdirectorio de Pages', async () => {
  assert.equal(manifest.name, 'MILTON');
  assert.equal(manifest.short_name, 'MILTON');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'es');
  for (const field of ['id', 'start_url', 'scope']) {
    assert.equal(new URL(manifest[field], manifestUrl).href, root);
  }

  const html = await read('../index.html');
  assert.match(html.toString(), /rel="manifest" href="\.\/manifest\.webmanifest"/);
  assert.match(html.toString(), /rel="icon" href="\.\/assets\/mark\.svg"/);
  assert.match(html.toString(), /rel="apple-touch-icon" href="\.\/assets\/icons\/apple-touch-icon\.png"/);
});

test('incluye PNG instalables en ambos tamaños y un icono para iOS', async () => {
  for (const purpose of ['any', 'maskable']) {
    const icons = manifest.icons.filter(icon => icon.purpose === purpose);
    assert.deepEqual(icons.map(icon => icon.sizes).sort(), ['192x192', '512x512']);
  }

  const apple = { src: './assets/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' };
  for (const { src, sizes, type } of [...manifest.icons, apple]) {
    assert.ok(new URL(src, manifestUrl).href.startsWith(root));
    assert.equal(type, 'image/png');
    const png = await read('../' + src);
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes);
  }
});
