/*
  Tests du bilan hebdo des provenances de /api/keep-alive, sans réseau.
  Chiffres fictifs : aucun vrai compte d'inscrits dans ce dépôt public.
*/

import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.RESEND_API_KEY = 're_cle_factice_pour_les_tests';
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_ANON_KEY;

const {
  bilanDu,
  cleBilan,
  composerBilanProvenance,
  envoyerRapport,
} = await import('../../api/keep-alive.js');

const LUNDI = new Date('2026-03-09T04:05:00Z');
const MARDI = new Date('2026-03-10T04:05:00Z');

const BILAN = {
  debut: '2026-03-02',
  fin: '2026-03-08',
  lignes: [
    { canal: 'Moteurs de recherche', source: 'exemple-moteur.test', semaine: 3, semaine_precedente: 1, cumul: 9 },
    { canal: 'Réseaux sociaux', source: 't.co', semaine: 1, semaine_precedente: 0, cumul: 2 },
    { canal: 'Moteurs de recherche', source: 'autre-moteur.test', semaine: 0, semaine_precedente: 1, cumul: 1 },
    { canal: 'Direct', source: 'direct', semaine: 0, semaine_precedente: 2, cumul: 5 },
    { canal: 'Avant le suivi', source: 'avant-suivi', semaine: 0, semaine_precedente: 0, cumul: 4 },
  ],
};

test('bilanDu : le lundi UTC, ou à la demande', () => {
  assert.equal(bilanDu(LUNDI, false), true);
  assert.equal(bilanDu(MARDI, false), false);
  assert.equal(bilanDu(MARDI, true), true);
});

test('cleBilan : une clé par semaine, une clé horaire pour le test', () => {
  assert.equal(cleBilan('2026-03-02', false, LUNDI), 'bilan-provenance/2026-03-02');
  assert.equal(cleBilan('2026-03-02', true, LUNDI), 'bilan-provenance-test/2026-03-09T04');
});

test('composerBilanProvenance : totaux, période et regroupement par canal', () => {
  const { sujet, html, debut } = composerBilanProvenance({ bilan: BILAN, maintenant: LUNDI });
  assert.equal(debut, '2026-03-02');
  assert.equal(sujet, '📈 Cards Trading : 4 inscriptions du 2 mars au 8 mars');
  assert.match(html, />4<\/div>\s*<div[^>]*>cette semaine/);
  assert.match(html, />4<\/div>\s*<div[^>]*>semaine précédente/);
  assert.match(html, />21<\/div>\s*<div[^>]*>au total/);
  /* Canal « Moteurs de recherche » cumulé : 3 / 2 / 10, avant les réseaux */
  assert.ok(html.indexOf('Moteurs de recherche') < html.indexOf('Réseaux sociaux'));
  assert.ok(html.includes('exemple-moteur.test'));
  /* Pas de sous-ligne « direct » sous le canal Direct */
  assert.ok(!html.includes('>direct<'));
});

test('composerBilanProvenance : singulier et zéro', () => {
  const un = composerBilanProvenance({
    bilan: { ...BILAN, lignes: [{ canal: 'Direct', source: 'direct', semaine: 1, semaine_precedente: 0, cumul: 1 }] },
  });
  assert.match(un.sujet, /: 1 inscription du/);
  const zero = composerBilanProvenance({ bilan: { ...BILAN, lignes: [] } });
  assert.match(zero.sujet, /: 0 inscription du/);
  assert.match(zero.html, /Aucune inscription/);
});

test('composerBilanProvenance : source échappée avant le HTML', () => {
  const { html } = composerBilanProvenance({
    bilan: { ...BILAN, lignes: [{ canal: 'Autres sites', source: '<b>x</b>', semaine: 1, semaine_precedente: 0, cumul: 1 }] },
  });
  assert.ok(!html.includes('<b>x</b>'));
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;'));
});

test('composerBilanProvenance : fonction SQL absente, on le dit', () => {
  const r = composerBilanProvenance({ bilan: null, maintenant: LUNDI });
  assert.match(r.sujet, /illisible/);
  assert.match(r.html, /beta_provenance_hebdo/);
  assert.equal(r.debut, 'indisponible-2026-03-09');
});

test('composerBilanProvenance : même texte à chaque appel du lundi', () => {
  const a = composerBilanProvenance({ bilan: BILAN, maintenant: LUNDI });
  const b = composerBilanProvenance({ bilan: BILAN, maintenant: new Date('2026-03-09T22:00:00Z') });
  assert.equal(a.html, b.html);
  assert.equal(a.sujet, b.sujet);
});

test('envoyerRapport : clé de bilan transmise à Resend', async () => {
  let entetes = null;
  const fetchImpl = async (_url, options) => {
    entetes = options.headers;
    return { ok: true, status: 200, json: async () => ({ id: 'x' }) };
  };
  const r = await envoyerRapport({ sujet: 's', html: 'h' }, 'bilan-provenance/2026-03-02', {
    fetchImpl, cleApi: 'k', libelle: 'bilan des provenances',
  });
  assert.equal(r, 'envoye');
  assert.equal(entetes['Idempotency-Key'], 'bilan-provenance/2026-03-02');
});
