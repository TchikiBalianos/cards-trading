import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  heureParisVersIso, jourParis, lundiDe, ajouterJours, planEditorial,
  analyser, decrire,
} from './semaine-sociale.mjs';
import { semaineNo, planSemaine, AUTRES } from '../prochain-article.mjs';

test('heure d\'été : 10h20 à Paris = 08h20 UTC (valeur relue dans Buffer)', () => {
  assert.equal(heureParisVersIso('2026-10-01', '10:20'), '2026-10-01T08:20:00.000Z');
});

test('heure d\'hiver : le décalage change le dimanche 25 octobre 2026', () => {
  assert.equal(heureParisVersIso('2026-10-24', '10:20'), '2026-10-24T08:20:00.000Z');
  assert.equal(heureParisVersIso('2026-10-25', '10:20'), '2026-10-25T09:20:00.000Z');
  assert.equal(heureParisVersIso('2026-10-26', '11:30'), '2026-10-26T10:30:00.000Z');
});

test('jourParis : un instant tardif en UTC est déjà le lendemain à Paris', () => {
  assert.equal(jourParis('2026-10-01T22:30:00Z'), '2026-10-02');
  assert.equal(jourParis('2026-10-01T08:20:00Z'), '2026-10-01');
});

test('lundiDe et ajouterJours', () => {
  assert.equal(lundiDe('2026-10-04'), '2026-09-28');
  assert.equal(lundiDe('2026-09-28'), '2026-09-28');
  assert.equal(ajouterJours('2026-09-30', 3), '2026-10-03');
});

test('planEditorial : semaine ancrée One Piece, le mardi passe en Pokémon et le jeudi en autre TCG', () => {
  const p = planEditorial('2026-09-28');
  assert.deepEqual(p.map((c) => c.jour), ['2026-09-28', '2026-09-29', '2026-10-01', '2026-10-04']);
  assert.deepEqual(p.map((c) => c.pilier), ['cote', 'actu', 'communaute', 'coulisses']);
  assert.deepEqual(p.map((c) => c.licence), ['pokemon', 'pokemon', 'yugioh', 'mixte']);
  assert.equal(p[2].creneaux.twitter, '2026-10-01T08:20:00.000Z');
});

test('planEditorial : semaine ancrée Pokémon, le mardi et le jeudi passent en One Piece', () => {
  const p = planEditorial('2026-10-05');
  assert.deepEqual(p.map((c) => c.licence), ['pokemon', 'one-piece', 'one-piece', 'mixte']);
});

test('le jeudi « autre TCG » diffère toujours de l’article du vendredi', () => {
  for (let i = 0; i < 20; i++) {
    const lundi = ajouterJours('2026-09-28', 7 * i);
    const n = semaineNo(new Date(`${lundi}T00:00:00Z`));
    const plan = planSemaine(n);
    if (plan.articles[0].categorie !== 'one-piece') continue;
    const jeudi = planEditorial(lundi)[2].licence;
    assert.ok(AUTRES.includes(jeudi), jeudi);
    assert.notEqual(jeudi, plan.articles[1].categorie);
  }
});

test('mix 45/20/20/15 : sur deux semaines, relais compris, chaque part reste à 3 points près', () => {
  const semaine = (lundi) => {
    const plan = planSemaine(semaineNo(new Date(`${lundi}T00:00:00Z`)));
    const relais = [plan.articles[0].categorie, 'pokemon', plan.articles[1].categorie]; // mercredi, vendredi (cotes), samedi
    return [...planEditorial(lundi).map((c) => c.licence), ...relais];
  };
  const tout = [...semaine('2026-09-28'), ...semaine('2026-10-05')];
  const part = (f) => (100 * tout.filter(f).length) / tout.length;
  assert.equal(tout.length, 14);
  assert.ok(Math.abs(part((l) => l === 'pokemon') - 45) <= 3);
  assert.ok(Math.abs(part((l) => l === 'one-piece') - 20) <= 3);
  assert.ok(Math.abs(part((l) => AUTRES.includes(l)) - 20) <= 3);
  assert.ok(Math.abs(part((l) => l === 'mixte') - 15) <= 3);
});

const MAINTENANT = '2026-09-29T14:00:00Z'; // mardi

const post = (id, service, status, dueAt, text) => ({ id, channelService: service, status, dueAt, text });

test('analyser : rien à signaler quand chaque jour éditorial a son post programmé', () => {
  const posts = [];
  for (const j of ['2026-09-30', '2026-10-01', '2026-10-04', '2026-10-05', '2026-10-06']) {
    posts.push(post(`x${j}`, 'twitter', 'scheduled', heureParisVersIso(j, '10:20')));
    posts.push(post(`i${j}`, 'instagram', 'scheduled', heureParisVersIso(j, '11:30')));
  }
  assert.deepEqual(analyser({ posts, maintenant: MAINTENANT, services: ['twitter', 'instagram'] }), []);
});

test('analyser : un brouillon daté de demain est signalé, il ne partira pas sans clic', () => {
  const posts = [post('b1', 'twitter', 'draft', '2026-10-01T08:20:00.000Z')];
  const a = analyser({ posts, maintenant: '2026-09-30T18:00:00Z', editorial: false });
  assert.equal(a.length, 1);
  assert.equal(a[0].type, 'brouillon_non_valide');
  assert.match(decrire(a[0]), /ne partira pas/);
});

test('analyser : un brouillon dont l\'heure est passée est signalé comme périmé', () => {
  const posts = [post('b1', 'twitter', 'draft', '2026-09-29T08:20:00.000Z')];
  const a = analyser({ posts, maintenant: MAINTENANT, editorial: false });
  assert.deepEqual(a.map((x) => x.type), ['brouillon_perime']);
});

test('analyser : un brouillon lointain n\'alerte pas encore', () => {
  const posts = [post('b1', 'twitter', 'draft', '2026-10-04T08:20:00.000Z')];
  assert.deepEqual(analyser({ posts, maintenant: MAINTENANT, editorial: false }), []);
});

test('analyser : le même texte deux fois le même jour sur un réseau fait un doublon', () => {
  const posts = [
    post('a', 'twitter', 'scheduled', '2026-10-01T08:20:00.000Z', '🔥 Ta chase card du moment ?'),
    post('b', 'twitter', 'scheduled', '2026-10-01T09:45:00.000Z', '🔥 Ta  chase card du moment ?\n'),
  ];
  const a = analyser({ posts, maintenant: MAINTENANT, editorial: false });
  assert.equal(a.length, 1);
  assert.equal(a[0].type, 'doublon');
  assert.deepEqual(a[0].ids, ['a', 'b']);
});

test('analyser : deux posts différents le même jour ne sont pas un doublon (jeudi : post + relais de la cote)', () => {
  const posts = [
    post('a', 'twitter', 'sent', '2026-10-01T08:20:00.000Z', '🔥 Ta chase card du moment ?'),
    post('b', 'twitter', 'scheduled', '2026-10-01T13:00:00.000Z', '📈 Les cotes de la semaine'),
    post('c', 'twitter', 'scheduled', '2026-10-01T15:00:00.000Z'),
  ];
  assert.deepEqual(analyser({ posts, maintenant: MAINTENANT, editorial: false }), []);
});

test('analyser : un brouillon périmé ne compte pas dans un doublon', () => {
  const posts = [
    post('vieux', 'twitter', 'draft', '2026-09-29T08:20:00.000Z'),
    post('a', 'twitter', 'scheduled', '2026-09-29T15:00:00.000Z'),
  ];
  const types = analyser({ posts, maintenant: MAINTENANT, editorial: false }).map((x) => x.type);
  assert.deepEqual(types, ['brouillon_perime']);
});

test('analyser : un jour éditorial sans post est manquant, un mercredi vide ne l\'est pas', () => {
  const a = analyser({ posts: [], maintenant: MAINTENANT, horizonManquant: 3 });
  const manquants = a.filter((x) => x.service === 'twitter').map((x) => x.jour);
  /* mardi 29 → jours 30 (mer), 1er (jeu), 2 (ven) : seul le jeudi est éditorial */
  assert.deepEqual(manquants, ['2026-10-01']);
});

test('analyser : la file à 8 ou 9 posts ne déclenche rien, seule la file pleine (10) prévient', () => {
  const file = (n) => Array.from({ length: n }, (_, i) =>
    post(`p${i}`, 'twitter', 'scheduled', heureParisVersIso(ajouterJours('2026-09-30', i), '10:20')));
  const quota = (n) => analyser({ posts: file(n), maintenant: MAINTENANT, editorial: false, horizonJours: 12 })
    .filter((x) => x.type === 'quota').length;
  assert.equal(quota(8), 0, 'la cible du plan de com');
  assert.equal(quota(9), 0, 'une place libre : pas un problème');
  assert.equal(quota(10), 1);
});

test('analyser : un post en erreur récent est signalé, un ancien ne l\'est plus', () => {
  const recent = [post('e1', 'instagram', 'error', '2026-09-28T09:30:00.000Z')];
  assert.deepEqual(analyser({ posts: recent, maintenant: MAINTENANT, editorial: false }).map((x) => x.type), ['echec']);
  const ancien = [post('e2', 'instagram', 'error', '2026-09-20T09:30:00.000Z')];
  assert.deepEqual(analyser({ posts: ancien, maintenant: MAINTENANT, editorial: false }), []);
});

test('analyser : un jour éditorial à plus de 2 jours n\'est pas encore signalé manquant', () => {
  /* mardi soir : le jeudi est à 2 jours (signalé), le lundi suivant à 6 jours (pas encore) */
  const a = analyser({ posts: [], maintenant: MAINTENANT });
  const jours = [...new Set(a.filter((x) => x.type === 'manquant').map((x) => x.jour))];
  assert.deepEqual(jours, ['2026-10-01']);
});
