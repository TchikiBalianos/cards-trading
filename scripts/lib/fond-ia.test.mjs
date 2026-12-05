import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  SCENES_FOND, MAX_IMAGES_PAR_PASSAGE, creerFondIA, inviteFond, masquer, sceneDe, teinteDe,
} from './fond-ia.mjs';
import { verifierScenes } from './essai-images.mjs';
import { genererImage, verifierPrompt } from './image-ia.mjs';
import { ETIQUETTES } from './charte.mjs';

const ENV = { CLOUDFLARE_ACCOUNT_ID: 'compte-secret-123', CLOUDFLARE_API_TOKEN: 'jeton-secret-456' };
const TAILLES = [{ largeur: 1080, hauteur: 1080 }, { largeur: 1200, hauteur: 630 }];
const CATEGORIES = [...Object.keys(ETIQUETTES), undefined];

/* Une image qui a du relief : un aplat serait pris pour un filtre de contenu. */
const photo = () => sharp({
  create: { width: 1184, height: 880, channels: 3, background: '#101830' },
}).composite([{
  input: { create: { width: 592, height: 880, channels: 3, background: '#c08040' } }, left: 592, top: 0,
}]).jpeg().toBuffer();

function montage({ echecs = [], octets, ...options } = {}) {
  const appels = [];
  const lignes = [];
  const generer = async (fournisseur, invite, reglages) => {
    appels.push({ fournisseur, invite, reglages });
    const echec = echecs[appels.length - 1];
    if (echec) throw Object.assign(new Error(echec.message), { statut: echec.statut });
    return { octets: octets ?? await photo(), format: 'jpeg' };
  };
  const fondIA = creerFondIA({ env: ENV, journal: (l) => lignes.push(l), generer, ...options });
  return { fondIA, appels, lignes };
}

/* ── Invites ───────────────────────────────────────────────── */

test('toutes les invites, à toutes les teintes, respectent les règles de l\'essai', () => {
  for (const categorie of CATEGORIES) {
    assert.doesNotThrow(() => verifierScenes(SCENES_FOND, (s) => inviteFond(s, categorie)), String(categorie));
    for (const s of SCENES_FOND) assert.doesNotThrow(() => verifierPrompt(inviteFond(s, categorie)), s.id);
  }
});

test('aucune scène de vignette ne met de présence humaine (HTTP 500 du 8 novembre 2026)', () => {
  for (const s of SCENES_FOND) {
    assert.doesNotMatch(s.prompt, /\b(hands?|fingers?|people|persons?|players?|portraits?|man|woman)\b/i, s.id);
  }
});

test('la teinte suit la licence sans la nommer, avec un défaut pour le reste', () => {
  assert.equal(teinteDe('one-piece'), 'deep crimson red');
  assert.equal(teinteDe('guide'), 'warm golden');
  assert.equal(teinteDe(undefined), 'warm golden');
  assert.equal(teinteDe('constructor'), 'warm golden');
  assert.match(inviteFond(SCENES_FOND[0], 'lorcana'), /turquoise teal accent/);
  assert.doesNotMatch(inviteFond(SCENES_FOND[0], 'lorcana'), /lorcana/i);
});

test('la scène dépend du slug, de façon stable, et les scènes se répartissent', () => {
  assert.equal(sceneDe('mon-article').id, sceneDe('mon-article').id);
  const vues = new Set(Array.from({ length: 60 }, (_, i) => sceneDe(`article-${i}`).id));
  assert.ok(vues.size >= 6, `${vues.size} scènes seulement`);
});

/* ── Succès ────────────────────────────────────────────────── */

test('une seule image pour les deux formats, recadrée à chacun', async () => {
  const { fondIA, appels, lignes } = montage();
  const r = await fondIA('mon-article', 'pokemon', TAILLES);
  assert.equal(appels.length, 1);
  assert.equal(appels[0].fournisseur, 'cloudflare');
  assert.equal(appels[0].reglages.ratio, '4:3');
  assert.equal(appels[0].invite, inviteFond(sceneDe('mon-article'), 'pokemon'));
  assert.equal(r.scene, sceneDe('mon-article').id);
  const dimensions = await Promise.all(r.fonds.map(async (f) => {
    const m = await sharp(f).metadata();
    return `${m.width}x${m.height} ${m.format}`;
  }));
  assert.deepEqual(dimensions, ['1080x1080 png', '1200x630 png']);
  assert.deepEqual(lignes, []);
});

/* ── Replis ────────────────────────────────────────────────── */

test('secret absent : aucun appel, un avertissement qui nomme le secret', async () => {
  for (const env of [{}, { ...ENV, CLOUDFLARE_API_TOKEN: '' }]) {
    const { fondIA, appels, lignes } = montage({ env });
    assert.equal(await fondIA('mon-article', 'pokemon', TAILLES), null);
    assert.equal(appels.length, 0);
    assert.match(lignes[0], /^::warning::mon-article : .*CLOUDFLARE_API_TOKEN.*motif/);
    assert.doesNotMatch(lignes[0], /secret-/);
  }
});

test('HTTP 500 : motif, aucune relance, l\'article suivant est quand même tenté', async () => {
  const { fondIA, appels, lignes } = montage({ echecs: [{ message: 'cloudflare : HTTP 500 AiError', statut: 500 }] });
  assert.equal(await fondIA('premier', 'pokemon', TAILLES), null);
  assert.equal(appels.length, 1);
  assert.ok(await fondIA('second', 'pokemon', TAILLES));
  assert.equal(appels.length, 2);
  assert.equal(lignes.length, 1);
  assert.match(lignes[0], /^::warning::premier : .*HTTP 500/);
});

test('401, 403 et 429 coupent les appels du passage', async () => {
  for (const statut of [401, 403, 429]) {
    const { fondIA, appels, lignes } = montage({ echecs: [{ message: `cloudflare : HTTP ${statut}`, statut }] });
    assert.equal(await fondIA('premier', 'magic', TAILLES), null);
    assert.equal(await fondIA('second', 'magic', TAILLES), null);
    assert.equal(appels.length, 1, String(statut));
    assert.match(lignes[1], new RegExp(`second.*HTTP ${statut}`));
  }
});

test('le plafond par passage arrête les appels', async () => {
  const { fondIA, appels, lignes } = montage();
  for (let i = 0; i < MAX_IMAGES_PAR_PASSAGE + 2; i++) await fondIA(`article-${i}`, 'pokemon', TAILLES);
  assert.equal(appels.length, MAX_IMAGES_PAR_PASSAGE);
  assert.equal(lignes.length, 2);
  assert.match(lignes[0], /plafond/);
});

test('un appel raté compte dans le plafond', async () => {
  const { fondIA, appels } = montage({ maximum: 1, echecs: [{ message: 'délai dépassé' }] });
  await fondIA('premier', 'pokemon', TAILLES);
  await fondIA('second', 'pokemon', TAILLES);
  assert.equal(appels.length, 1);
});

test('des octets illisibles ou un aplat noir retombent sur le motif', async () => {
  const noir = await sharp({ create: { width: 1184, height: 880, channels: 3, background: '#000000' } }).png().toBuffer();
  const tronque = (await photo()).subarray(0, 40);
  for (const octets of [Buffer.from('pas une image'), tronque, noir]) {
    const { fondIA, lignes } = montage({ octets });
    assert.equal(await fondIA('mon-article', 'pokemon', TAILLES), null);
    assert.equal(lignes.length, 1);
  }
});

test('une erreur sans message ni statut ne fait pas tomber le générateur', async () => {
  for (const jete of ['texte brut', undefined, null]) {
    const lignes = [];
    const fondIA = creerFondIA({
      env: ENV, journal: (l) => lignes.push(l), generer: async () => { throw jete; },
    });
    assert.equal(await fondIA('mon-article', 'pokemon', TAILLES), null);
    assert.equal(lignes.length, 1);
  }
});

/* Avec le vrai client Cloudflare et un faux réseau. */
test('refus du filtre, réseau coupé et réponse vide : motif, sans secret au journal', async () => {
  const reseaux = [
    async () => new Response(JSON.stringify({ success: false, errors: [{ message: 'AiError: NSFW content detected' }] }), { status: 400 }),
    async () => { throw new Error(`Headers.append: "Bearer ${ENV.CLOUDFLARE_API_TOKEN}" is an invalid header value (${ENV.CLOUDFLARE_ACCOUNT_ID}).`); },
    async () => new Response(JSON.stringify({ success: true, result: {} }), { status: 200 }),
    async () => new Response('<html>502</html>', { status: 502 }),
  ];
  for (const fetchImpl of reseaux) {
    const lignes = [];
    const fondIA = creerFondIA({
      env: ENV,
      journal: (l) => lignes.push(l),
      generer: (f, invite, options) => genererImage(f, invite, { ...options, fetchImpl }),
    });
    assert.equal(await fondIA('mon-article', 'pokemon', TAILLES), null);
    assert.equal(lignes.length, 1);
    assert.match(lignes[0], /^::warning::mon-article : fond IA indisponible \(cloudflare : /);
    assert.doesNotMatch(lignes[0], /secret-123|secret-456/);
  }
});

test('masquer retire les secrets, même coupés par un retour à la ligne, et tient sur une ligne', () => {
  const env = { CLOUDFLARE_ACCOUNT_ID: 'abcdef', CLOUDFLARE_API_TOKEN: 'moitie-une\nmoitie-deux' };
  const propre = masquer('refus de "Bearer moitie-une\nmoitie-deux" pour abcdef\n::error::', env);
  assert.doesNotMatch(propre, /moitie|abcdef|\n/);
  assert.equal(masquer('message sans secret', {}), 'message sans secret');
});
