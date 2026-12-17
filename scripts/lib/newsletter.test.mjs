import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  JOUR_MS, dateResend, debutFenetre, dernierDigestEnvoye, dansLaFenetre, podiumRecent,
} from './newsletter.mjs';

const SAMEDI_19 = Date.parse('2026-12-19T11:37:00Z');
const PREFIXE = 'Digest hebdo — ';

test('lit les dates Resend « 2026-12-05 19:28:25.603046+00 »', () => {
  assert.equal(dateResend('2026-12-05 19:28:25.603046+00'), Date.parse('2026-12-05T19:28:25.603Z'));
  assert.equal(dateResend(null), null);
  assert.equal(dateResend('n importe quoi'), null);
});

test('la fenêtre part du dernier digest envoyé, bornée entre 7 et 21 jours', () => {
  const envoi5 = Date.parse('2026-12-05T19:28:25Z');
  assert.equal(debutFenetre(envoi5, SAMEDI_19), envoi5);
  assert.equal(debutFenetre(null, SAMEDI_19), SAMEDI_19 - 7 * JOUR_MS);
  assert.equal(debutFenetre(SAMEDI_19 - JOUR_MS, SAMEDI_19), SAMEDI_19 - 7 * JOUR_MS);
  assert.equal(debutFenetre(Date.parse('2026-10-10T00:00:00Z'), SAMEDI_19), SAMEDI_19 - 21 * JOUR_MS);
});

test('ne retient que les digests envoyés portant le préfixe', () => {
  const liste = [
    { name: 'Digest hebdo — 2026-12-05', status: 'sent', created_at: '2026-12-05 19:28:25.603046+00' },
    { name: 'Digest hebdo — 2026-12-12', status: 'draft', created_at: '2026-12-12 19:28:25+00' },
    { name: 'Annonce manuelle', status: 'sent', created_at: '2026-12-15 10:00:00+00' },
    { name: 'Digest hebdo — 2026-11-21', status: 'sent', created_at: '2026-11-21 18:09:55+00' },
  ];
  assert.equal(dernierDigestEnvoye(liste, PREFIXE), Date.parse('2026-12-05T19:28:25.603Z'));
  assert.equal(dernierDigestEnvoye([], PREFIXE), null);
});

test('un article fusionné après sa pubDate entre dans le digest suivant (FB12, décembre 2026)', () => {
  const debut = Date.parse('2026-12-05T19:28:25Z');
  const fb12 = { pubDate: '2026-12-05', miseEnLigne: Date.parse('2026-12-09T01:01:29Z') };
  assert.equal(dansLaFenetre(fb12, debut, SAMEDI_19), true);
  /* Sans date de mise en ligne, la pubDate seule le sortait de la fenêtre. */
  assert.equal(dansLaFenetre({ pubDate: '2026-12-05', miseEnLigne: null }, debut, SAMEDI_19), false);
});

test('un article déjà couvert par le digest envoyé n’est pas répété', () => {
  const debut = Date.parse('2026-12-05T19:28:25Z');
  assert.equal(dansLaFenetre({ pubDate: '2026-11-27', miseEnLigne: Date.parse('2026-11-30T00:42:33Z') }, debut, SAMEDI_19), false);
});

test('un article programmé (pubDate future) attend sa date', () => {
  assert.equal(dansLaFenetre({ pubDate: '2026-12-22', miseEnLigne: Date.parse('2026-12-16T00:00:00Z') }, 0, SAMEDI_19), false);
});

test('podium : le plus récent de moins de 7 jours, One Piece compris', () => {
  const pokemon = [{ date: '2026-12-04', marche: 'jp', podium: [{ id: 'a', refLongue: 'X 1/2' }] }];
  const op = [{ date: '2026-12-17', marche: 'op', podium: [{ id: 'OP16-118', nom: 'Luffy', set: 'OP-16' }] }];
  const choisi = podiumRecent([pokemon, op], SAMEDI_19);
  assert.equal(choisi.marche, 'op');
  assert.equal(choisi.podium[0].refLongue, 'OP16-118');
});

test('podium : rien si tout a plus de 7 jours', () => {
  const pokemon = [{ date: '2026-12-04', marche: 'jp', podium: [{ id: 'a' }] }];
  assert.equal(podiumRecent([pokemon, null], SAMEDI_19), null);
});

test('envoi programmé : dimanche 10 h à Paris (heure d’hiver)', async () => {
  const { dimancheDixHeuresParis } = await import('./newsletter.mjs');
  assert.equal(new Date(dimancheDixHeuresParis(SAMEDI_19)).toISOString(), '2026-12-20T09:00:00.000Z');
});

test('envoi programmé : dimanche 10 h à Paris (heure d’été)', async () => {
  const { dimancheDixHeuresParis } = await import('./newsletter.mjs');
  assert.equal(new Date(dimancheDixHeuresParis(Date.parse('2027-06-12T11:37:00Z'))).toISOString(), '2027-06-13T08:00:00.000Z');
});

test('envoi programmé : run retardé au dimanche matin, 4 h de délai gardées', async () => {
  const { dimancheDixHeuresParis } = await import('./newsletter.mjs');
  const dimanche730 = Date.parse('2026-12-13T06:30:00Z');
  assert.equal(dimancheDixHeuresParis(dimanche730), dimanche730 + 4 * 3600 * 1000);
});

test('envoi programmé : run après 10 h le dimanche, dimanche suivant', async () => {
  const { dimancheDixHeuresParis } = await import('./newsletter.mjs');
  assert.equal(new Date(dimancheDixHeuresParis(Date.parse('2026-12-20T12:00:00Z'))).toISOString(), '2026-12-27T09:00:00.000Z');
});
