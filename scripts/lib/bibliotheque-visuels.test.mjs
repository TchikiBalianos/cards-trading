import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/* Bibliothèque de visuels (data/visuels/) : des liens et des conditions, jamais
   un fichier d'un tiers. Chaque entrée doit dire d'où elle vient et sous quelle
   licence, sinon le relecteur ne peut pas la vérifier. */

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const lire = (f) => JSON.parse(readFileSync(join(RACINE, 'data', 'visuels', f), 'utf8'));

test('gifs : chaque gif Pixabay a sa page, son aperçu et son auteur', () => {
  const { emotions } = lire('gifs.json');
  const ids = new Set();
  for (const [emotion, { quand, gifs }] of Object.entries(emotions)) {
    assert.ok(quand, `${emotion} : dire quand l'utiliser`);
    assert.ok(gifs.length > 0, `${emotion} : au moins un gif`);
    for (const g of gifs) {
      assert.match(g.page, /^https:\/\/pixabay\.com\/gifs\//, `${g.id} : page Pixabay`);
      assert.match(g.apercu, /^https:\/\/cdn\.pixabay\.com\/animation\/.+\.gif$/, `${g.id} : aperçu gif`);
      assert.ok(g.auteur, `${g.id} : auteur`);
      assert.ok(!ids.has(g.id), `${g.id} : identifiant en double`);
      ids.add(g.id);
    }
  }
});

test('gifs : aucun gif écarté ne revient dans la bibliothèque', () => {
  const { emotions, ecartes } = lire('gifs.json');
  const pages = new Set(Object.values(emotions).flatMap((e) => e.gifs.map((g) => g.page)));
  for (const e of ecartes) assert.ok(!pages.has(e.page), `${e.page} est écarté : ${e.motif}`);
});

test('sources de cartes : un statut connu, des conditions et une page source', () => {
  const { licences } = lire('sources-cartes.json');
  const statuts = ['en-service', 'utilisable', 'a-trancher', 'bloque'];
  for (const l of licences) {
    assert.ok(statuts.includes(l.statut), `${l.licence} : statut ${l.statut}`);
    assert.ok(l.usage_admis, `${l.licence} : usage admis`);
    if (l.statut !== 'bloque') {
      assert.ok(l.conditions, `${l.licence} : conditions lues à la source`);
      assert.ok(l.pages.length > 0, `${l.licence} : page des conditions`);
    }
  }
});
