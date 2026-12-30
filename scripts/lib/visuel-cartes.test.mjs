import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { verifierSpec } from './visuel-spec.mjs';
import { genererVisuel, FORMATS } from './visuel-social.mjs';

const images = [1, 2, 3, 4].map((n) => `https://exemple.com/carte-${n}.png`);
const spec = { type: 'cartes', titre: 'Quatre promos', images };

test('« cartes » exige quatre images https, hors réseaux sociaux', () => {
  assert.doesNotThrow(() => verifierSpec(spec));
  assert.throws(() => verifierSpec({ ...spec, images: images.slice(1) }), /quatre/);
  assert.throws(() => verifierSpec({ ...spec, images: undefined }), /quatre/);
  assert.throws(() => verifierSpec({ ...spec, images: [...images.slice(1), 'http://exemple.com/a.png'] }), /https/);
  assert.throws(() => verifierSpec({ ...spec, images: [...images.slice(1), 'https://pbs.twimg.com/a.jpg'] }), /réseau social/);
});

test('« cartes » rend les deux formats aux bonnes dimensions', async (t) => {
  const scan = await sharp({ create: { width: 733, height: 1024, channels: 3, background: '#fff' } }).png().toBuffer();
  t.mock.method(globalThis, 'fetch', async () => new Response(scan));
  for (const [reseau, f] of Object.entries(FORMATS)) {
    const m = await sharp(await genererVisuel(spec, 'pokemon', reseau)).metadata();
    assert.deepEqual([m.width, m.height], [f.largeur, f.hauteur]);
  }
});
