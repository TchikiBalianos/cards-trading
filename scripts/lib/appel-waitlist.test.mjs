import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { typeAppel, texteAppel, TYPES_APPEL } from './appel-waitlist.mjs';

test('un guide pour débutant reçoit l’appel débutant', () => {
  assert.equal(typeAppel({ slug: 'guide-demarrage-pokemon-tcg', category: 'pokemon', tags: ['guide', 'débutant', 'meta'] }), 'debutant');
});

test('un article de marché l’emporte sur la méta', () => {
  assert.equal(typeAppel({ slug: 'x', category: 'pokemon', tags: ['meta', 'marché'] }), 'valeur');
});

test('les accents et la casse des tags ne comptent pas', () => {
  assert.equal(typeAppel({ slug: 'x', category: 'lorcana', tags: ['Compétitif'] }), 'joueur');
});

test('une annonce d’extension reçoit l’appel sortie', () => {
  assert.equal(typeAppel({ slug: 'op19-egghead-vegapunk-booster-devoile-2026', category: 'one-piece', tags: ['actualite'] }), 'sortie');
});

test('le frontmatter `appel` force le type', () => {
  assert.equal(typeAppel({ slug: 'x', category: 'pokemon', tags: ['meta'], appel: 'sortie' }), 'sortie');
});

test('un `appel` inconnu est ignoré', () => {
  assert.equal(typeAppel({ slug: 'x', category: 'magic', tags: [], appel: 'nimporte' }), 'general');
});

test('chaque type a un titre, un texte et un bouton, sans tiret cadratin', () => {
  for (const t of TYPES_APPEL) {
    const a = texteAppel(t, 'One Piece');
    assert.ok(a.titre && a.texte && a.bouton, t);
    assert.doesNotMatch(a.titre + a.texte, /[–—]/, t);
  }
});

test('aucun chiffre hors du 0 % déjà promis par la landing', () => {
  for (const t of TYPES_APPEL) {
    const { titre, texte } = texteAppel(t, 'Pokémon');
    const chiffres = (titre + texte).match(/\d+/g) || [];
    assert.deepEqual([...new Set(chiffres)].filter((c) => c !== '0'), [], t);
  }
});

test('chaque article publié tombe dans un type', () => {
  const dossier = new URL('../../src/content/blog/', import.meta.url);
  for (const f of readdirSync(dossier).filter((n) => n.endsWith('.md'))) {
    const md = readFileSync(new URL(f, dossier), 'utf8');
    const category = (md.match(/^category:\s*"?([\w-]+)"?/m) || [])[1];
    const tags = JSON.parse((md.match(/^tags:\s*(\[.*\])/m) || [, '[]'])[1]);
    assert.ok(TYPES_APPEL.includes(typeAppel({ slug: f.replace(/\.md$/, ''), category, tags })), f);
  }
});

test('les tags priment sur le slug', () => {
  assert.equal(typeAppel({ slug: 'pokemon-guide-produits-novembre-2026', category: 'pokemon', tags: ['produits'] }), 'sortie');
  assert.equal(typeAppel({ slug: 'eb05-nico-robin-leader-heroines-vol2-2026', category: 'one-piece', tags: ['actualite'] }), 'sortie');
});

test('le lien vers la cote n’est offert qu’aux lecteurs Pokémon', () => {
  assert.ok(texteAppel('valeur', 'Pokémon').lien);
  assert.equal(texteAppel('valeur', 'One Piece').lien, null);
});
