import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nomVignette, aDejaUneVignette } from './vignette-article.mjs';

test('un article est nouveau tant qu\'il n\'a aucune vignette', () => {
  assert.equal(aDejaUneVignette('mon-article', []), false);
  /* Un autre article dont le nom commence ou finit pareil ne compte pas. */
  assert.equal(aDejaUneVignette('mon-article', ['mon-article-2026.png', 'un-mon-article.png', 'mon-article.jpg', 'semaine']), false);
});

test('n\'importe quelle version ou format fait d\'un article un article déjà illustré', () => {
  for (const fichier of ['mon-article.png', 'mon-article-og.png', 'mon-article-v2.png', 'mon-article-v12-og.png']) {
    assert.equal(aDejaUneVignette('mon-article', [fichier]), true, fichier);
  }
});

test('sans version, le nom reste celui de toujours', () => {
  assert.equal(nomVignette('mon-article', undefined), 'mon-article.png');
  assert.equal(nomVignette('mon-article', undefined, '-og'), 'mon-article-og.png');
});

test('la version passe avant le suffixe de format', () => {
  assert.equal(nomVignette('mon-article', 2), 'mon-article-v2.png');
  assert.equal(nomVignette('mon-article', 2, '-og'), 'mon-article-v2-og.png');
});

test('le générateur lit la version en texte, la page en nombre : même nom', () => {
  assert.equal(nomVignette('mon-article', '3', '-og'), nomVignette('mon-article', 3, '-og'));
});

test('une version vide, 1 ou invalide ne change pas le nom', () => {
  for (const version of ['', 1, '1', 'deux', 2.5, null]) {
    assert.equal(nomVignette('mon-article', version), 'mon-article.png');
  }
});
